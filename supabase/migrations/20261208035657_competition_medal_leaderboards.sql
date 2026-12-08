alter table public.competitions
  add column leaderboard_published boolean not null default false;

create table public.competition_score_tie_breaks (
  competition_id text not null
    references public.competitions(id) on delete cascade,
  category public.team_category not null,
  score_value numeric not null,
  team_id uuid not null references public.teams(id) on delete cascade,
  order_position integer not null check (order_position > 0),
  created_at timestamptz not null default now(),
  primary key (competition_id, category, score_value, team_id),
  unique (competition_id, category, score_value, order_position)
);

create index competition_score_tie_breaks_team_id_idx
  on public.competition_score_tie_breaks (team_id);

alter table public.competition_score_tie_breaks enable row level security;
grant select on public.competition_score_tie_breaks to anon, authenticated;
grant insert, update, delete on public.competition_score_tie_breaks to authenticated;
grant select (score_value, status) on public.scores to authenticated;
grant usage on type public.team_category to anon;

create policy "Published competition tie breaks are readable"
  on public.competition_score_tie_breaks for select to anon, authenticated
  using (
    exists (
      select 1
      from public.competitions as c
      where c.id = competition_id
        and c.leaderboard_published
    )
    or (select public.has_role(array['operator']::public.user_role[]))
  );

create policy "Operators manage competition tie breaks"
  on public.competition_score_tie_breaks for all to authenticated
  using ((select public.has_role(array['operator']::public.user_role[])))
  with check ((select public.has_role(array['operator']::public.user_role[])));

drop policy if exists "Active competitions are public" on public.competitions;
create policy "Active competitions are public"
  on public.competitions for select to anon, authenticated
  using (
    is_active
    or leaderboard_published
    or public.has_role(array['operator', 'panitia', 'juri']::public.user_role[])
  );

create or replace function public.get_leaderboard_competitions()
returns table (
  id text,
  title text,
  leaderboard_published boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.title, c.leaderboard_published
  from public.competitions as c
  where (select auth.uid()) is not null
  order by c.created_at;
$$;

revoke all on function public.get_leaderboard_competitions() from public, anon;
grant execute on function public.get_leaderboard_competitions() to authenticated;

create or replace function public.set_competition_score_tie_break(
  target_competition_id text,
  target_category public.team_category,
  target_score numeric,
  ordered_team_ids uuid[]
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  expected_team_ids uuid[];
  requested_team_ids uuid[];
begin
  if (select auth.uid()) is null
    or not public.has_role(array['operator']::public.user_role[])
  then
    raise exception 'Only operators can resolve tied competition scores';
  end if;

  if ordered_team_ids is null
    or cardinality(ordered_team_ids) < 2
    or exists (
      select 1
      from unnest(ordered_team_ids) as requested(team_id)
      where requested.team_id is null
    )
  then
    raise exception 'A tie break must contain at least two teams';
  end if;

  select coalesce(array_agg(tied.team_id order by tied.team_id), array[]::uuid[])
  into expected_team_ids
  from (
    select s.team_id
    from public.scores as s
    join public.teams as t on t.id = s.team_id
    where s.competition_id = target_competition_id
      and t.category = target_category
    group by s.team_id
    having bool_and(s.status = 'approved')
      and sum(s.score_value) = target_score
  ) as tied;

  select coalesce(array_agg(requested.team_id order by requested.team_id), array[]::uuid[])
  into requested_team_ids
  from unnest(ordered_team_ids) as requested(team_id);

  if cardinality(expected_team_ids) < 2
    or expected_team_ids is distinct from requested_team_ids
  then
    raise exception 'The supplied teams do not match the current tied score group';
  end if;

  delete from public.competition_score_tie_breaks
  where competition_id = target_competition_id
    and category = target_category
    and score_value = target_score;

  insert into public.competition_score_tie_breaks (
    competition_id,
    category,
    score_value,
    team_id,
    order_position
  )
  select
    target_competition_id,
    target_category,
    target_score,
    requested.team_id,
    requested.position::integer
  from unnest(ordered_team_ids) with ordinality as requested(team_id, position);

  update public.competitions
  set leaderboard_published = false
  where id = target_competition_id;

  return true;
end;
$$;

revoke all on function public.set_competition_score_tie_break(
  text, public.team_category, numeric, uuid[]
) from public, anon;
grant execute on function public.set_competition_score_tie_break(
  text, public.team_category, numeric, uuid[]
) to authenticated;

create or replace function public.publish_competition_leaderboard(
  target_competition_id text,
  should_publish boolean
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
    or not public.has_role(array['operator']::public.user_role[])
  then
    raise exception 'Only operators can publish competition results';
  end if;

  if should_publish and exists (
    with approved_totals as (
      select
        s.team_id,
        t.category,
        sum(s.score_value) as total_score
      from public.scores as s
      join public.teams as t on t.id = s.team_id
      where s.competition_id = target_competition_id
      group by s.team_id, t.category
      having bool_and(s.status = 'approved')
    ),
    tied_groups as (
      select
        category,
        total_score,
        count(*)::integer as team_count
      from approved_totals
      group by category, total_score
      having count(*) > 1
    )
    select 1
    from tied_groups as tied
    where (
      select count(*)
      from public.competition_score_tie_breaks as tie_break
      where tie_break.competition_id = target_competition_id
        and tie_break.category = tied.category
        and tie_break.score_value = tied.total_score
    ) <> tied.team_count
    or exists (
      select 1
      from approved_totals as approved
      where approved.category = tied.category
        and approved.total_score = tied.total_score
        and not exists (
          select 1
          from public.competition_score_tie_breaks as tie_break
          where tie_break.competition_id = target_competition_id
            and tie_break.category = tied.category
            and tie_break.score_value = tied.total_score
            and tie_break.team_id = approved.team_id
        )
    )
    or (
      select min(tie_break.order_position) <> 1
        or max(tie_break.order_position) <> tied.team_count
      from public.competition_score_tie_breaks as tie_break
      where tie_break.competition_id = target_competition_id
        and tie_break.category = tied.category
        and tie_break.score_value = tied.total_score
    )
  ) then
    raise exception 'Resolve all tied scores before publishing this competition';
  end if;

  update public.competitions
  set leaderboard_published = should_publish
  where id = target_competition_id;

  if not found then
    raise exception 'Competition not found';
  end if;

  return true;
end;
$$;

revoke all on function public.publish_competition_leaderboard(text, boolean)
  from public, anon;
grant execute on function public.publish_competition_leaderboard(text, boolean)
  to authenticated;

create or replace function public.unpublish_competition_result_after_score_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.competitions
    set leaderboard_published = false
    where id = old.competition_id
      and leaderboard_published;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    update public.competitions
    set leaderboard_published = false
    where id = new.competition_id
      and leaderboard_published;
  end if;

  return null;
end;
$$;

revoke all on function public.unpublish_competition_result_after_score_change()
  from public, anon, authenticated;

create trigger scores_unpublish_competition_result
  after insert or update or delete on public.scores
  for each row
  execute function public.unpublish_competition_result_after_score_change();

drop policy if exists "Published teams are public" on public.teams;
create policy "Published teams are public"
  on public.teams for select to anon, authenticated
  using (
    exists (
      select 1
      from public.event_settings as es
      where es.id and es.leaderboard_published
    )
    or exists (
      select 1
      from public.scores as s
      join public.competitions as c on c.id = s.competition_id
      where s.team_id = teams.id
        and s.status = 'approved'
        and c.leaderboard_published
    )
    or public.is_team_member(id)
    or public.has_role(array['operator', 'panitia', 'juri']::public.user_role[])
  );

drop policy if exists "Users see published or team scores" on public.scores;
create policy "Users see published or team scores"
  on public.scores for select to anon, authenticated
  using (
    (
      status = 'approved'
      and not exists (
        select 1
        from public.scores as incomplete
        where incomplete.competition_id = scores.competition_id
          and incomplete.team_id = scores.team_id
          and incomplete.status <> 'approved'
      )
      and (
        exists (
          select 1
          from public.event_settings as es
          where es.id and (es.leaderboard_published or es.certificates_published)
        )
        or exists (
          select 1
          from public.competitions as c
          where c.id = competition_id
            and c.leaderboard_published
        )
      )
    )
    or public.is_team_member(team_id)
    or public.can_judge_competition(competition_id)
    or public.has_role(array['operator']::public.user_role[])
  );

create or replace function public.get_workspace_scores()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', sc.id,
        'competitionId', sc.competition_id,
        'teamId', sc.team_id,
        'judgeId', case
          when public.has_role(array['operator']::public.user_role[])
            or public.can_judge_competition(sc.competition_id)
          then sc.juri_id
          else null
        end,
        'judgeName', case
          when public.has_role(array['operator']::public.user_role[])
            or public.can_judge_competition(sc.competition_id)
          then coalesce(j.full_name, '')
          else ''
        end,
        'criterionScores', case
          when public.has_role(array['operator']::public.user_role[])
            or public.can_judge_competition(sc.competition_id)
          then sc.criterion_scores
          else '{}'::jsonb
        end,
        'score', case
          when public.has_role(array['operator']::public.user_role[])
            or public.can_judge_competition(sc.competition_id)
            or sc.status = 'approved'
          then sc.score_value
          else null
        end,
        'status', sc.status,
        'feedback', case
          when public.has_role(array['operator']::public.user_role[])
            or public.can_judge_competition(sc.competition_id)
            or (public.is_team_member(sc.team_id) and sc.status = 'approved')
          then sc.feedback_notes
          else ''
        end
      ) order by sc.created_at
    ),
    '[]'::jsonb
  )
  from public.scores as sc
  left join public.profiles as j on j.id = sc.juri_id
  cross join public.event_settings as es
  where
    public.has_role(array['operator']::public.user_role[])
    or (
      public.has_role(array['juri']::public.user_role[])
      and public.can_judge_competition(sc.competition_id)
      and sc.juri_id = (select auth.uid())
      and exists (
        select 1
        from public.competition_checkins as checkin
        where checkin.competition_id = sc.competition_id
          and checkin.team_id = sc.team_id
      )
    )
    or public.is_team_member(sc.team_id)
    or (
      sc.status = 'approved'
      and not exists (
        select 1
        from public.scores as incomplete
        where incomplete.competition_id = sc.competition_id
          and incomplete.team_id = sc.team_id
          and incomplete.status <> 'approved'
      )
      and (
        (es.id and (es.leaderboard_published or es.certificates_published))
        or exists (
          select 1
          from public.competitions as c
          where c.id = sc.competition_id
            and c.leaderboard_published
        )
      )
    );
$$;

revoke all on function public.get_workspace_scores() from public;
grant execute on function public.get_workspace_scores() to anon, authenticated;