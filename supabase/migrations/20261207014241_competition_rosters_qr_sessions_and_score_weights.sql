alter table public.competitions
  add column participants_per_team integer not null default 1
    check (participants_per_team > 0),
  add column pinru_only boolean not null default false;

update public.competitions as competition
set criteria = coalesce(
  (
    select jsonb_agg(
      criterion.value || jsonb_build_object(
        'weight',
        case
          when criterion.ordinality = criterion_count.total then
            100 - (
              round(100::numeric / criterion_count.total, 2)
              * (criterion_count.total - 1)
            )
          else round(100::numeric / criterion_count.total, 2)
        end
      )
      order by criterion.ordinality
    )
    from jsonb_array_elements(competition.criteria)
      with ordinality as criterion(value, ordinality)
    cross join lateral (
      select jsonb_array_length(competition.criteria) as total
    ) as criterion_count
  ),
  '[]'::jsonb
)
where jsonb_array_length(competition.criteria) > 0;

create table public.competition_participants (
  competition_id text not null
    references public.competitions(id) on delete cascade,
  team_id uuid not null,
  user_id uuid not null,
  assigned_by uuid references public.profiles(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (competition_id, user_id),
  foreign key (team_id, user_id)
    references public.team_members(team_id, user_id) on delete cascade
);

create index competition_participants_team_competition_idx
  on public.competition_participants(team_id, competition_id);

alter table public.competition_participants enable row level security;
grant select on public.competition_participants to authenticated;

create policy "Users read relevant competition rosters"
  on public.competition_participants for select to authenticated
  using (
    public.has_role(array['operator']::public.user_role[])
    or public.can_access_companion_team(team_id)
    or user_id = (select auth.uid())
    or exists (
      select 1
      from public.judge_assignments as ja
      where ja.competition_id = competition_participants.competition_id
        and ja.juri_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.panitia_assignments as pa
      where pa.competition_id = competition_participants.competition_id
        and pa.panitia_id = (select auth.uid())
    )
  );

create table public.competition_sessions (
  id uuid primary key default gen_random_uuid(),
  competition_id text not null
    references public.competitions(id) on delete cascade,
  session_token uuid not null unique default gen_random_uuid(),
  started_by uuid not null references public.profiles(id),
  started_at timestamptz not null default now(),
  ended_by uuid references public.profiles(id),
  ended_at timestamptz,
  check ((ended_by is null) = (ended_at is null))
);

create index competition_sessions_competition_id_idx
  on public.competition_sessions(competition_id);

create unique index competition_sessions_one_active_per_competition_idx
  on public.competition_sessions(competition_id)
  where ended_at is null;

alter table public.competition_sessions enable row level security;
grant select on public.competition_sessions to authenticated;

create policy "Operators and assigned panitia read competition sessions"
  on public.competition_sessions for select to authenticated
  using (
    public.has_role(array['operator']::public.user_role[])
    or exists (
      select 1
      from public.panitia_assignments as pa
      where pa.competition_id = competition_sessions.competition_id
        and pa.panitia_id = (select auth.uid())
    )
  );

create table public.competition_checkins (
  competition_id text not null
    references public.competitions(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  session_id uuid not null
    references public.competition_sessions(id) on delete cascade,
  scanned_by uuid not null references public.profiles(id),
  scanned_at timestamptz not null default now(),
  primary key (competition_id, team_id)
);

create index competition_checkins_team_competition_idx
  on public.competition_checkins(team_id, competition_id);

alter table public.competition_checkins enable row level security;
grant select on public.competition_checkins to authenticated;

create policy "Assigned staff read competition check-ins"
  on public.competition_checkins for select to authenticated
  using (
    public.has_role(array['operator']::public.user_role[])
    or public.can_judge_competition(competition_id)
    or exists (
      select 1
      from public.panitia_assignments as pa
      where pa.competition_id = competition_checkins.competition_id
        and pa.panitia_id = (select auth.uid())
    )
  );

create or replace function public.prevent_roster_changes_after_session()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_competition_id text;
begin
  target_competition_id := case
    when tg_op = 'DELETE' then old.competition_id
    else new.competition_id
  end;

  if exists (
    select 1
    from public.competition_sessions as session
    where session.competition_id = target_competition_id
  ) then
    raise exception 'The participant roster is locked after the competition starts'
      using errcode = '23514';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_roster_changes_after_session() from public;

create trigger competition_participants_lock_after_start
  before insert or update or delete on public.competition_participants
  for each row execute function public.prevent_roster_changes_after_session();

create or replace function public.prevent_member_removal_after_session()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.competition_participants as roster
    join public.competition_sessions as session
      on session.competition_id = roster.competition_id
    where roster.team_id = old.team_id
      and roster.user_id = old.user_id
  ) then
    if tg_op = 'DELETE' then
      raise exception 'A participant in a started competition roster cannot be removed from the team'
        using errcode = '23514';
    end if;

    if old.team_id is distinct from new.team_id
      or old.user_id is distinct from new.user_id
    then
      raise exception 'A participant in a started competition roster cannot be removed from the team'
        using errcode = '23514';
    end if;

    if old.is_pinru is distinct from new.is_pinru
      and exists (
        select 1
        from public.competition_participants as roster
        join public.competitions as competition
          on competition.id = roster.competition_id
        join public.competition_sessions as session
          on session.competition_id = roster.competition_id
        where roster.team_id = old.team_id
          and roster.user_id = old.user_id
          and competition.pinru_only
      )
    then
      raise exception 'Pinru status cannot change after a Pinru-only competition starts'
      using errcode = '23514';
    end if;
  end if;

  return old;
end;
$$;

revoke all on function public.prevent_member_removal_after_session() from public;

create trigger team_members_lock_rostered_participants
  before delete or update of team_id, user_id, is_pinru on public.team_members
  for each row execute function public.prevent_member_removal_after_session();

create or replace function public.prevent_quota_changes_after_session()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.participants_per_team is distinct from old.participants_per_team
    and exists (
      select 1
      from public.competition_sessions as session
      where session.competition_id = old.id
    )
  then
    raise exception 'The participant quota is locked after the competition starts'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_quota_changes_after_session() from public;

create trigger competitions_lock_quota_after_start
  before update of participants_per_team on public.competitions
  for each row execute function public.prevent_quota_changes_after_session();

create or replace function public.set_competition_roster(
  target_competition_id text,
  target_team_id uuid,
  target_participant_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_count integer;
  selected_count integer;
  valid_count integer;
  pinru_only_competition boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required'
      using errcode = '42501';
  end if;

  if not public.has_role(array['operator']::public.user_role[])
    and not public.can_access_companion_team(target_team_id)
  then
    raise exception 'Only the assigned companion or an operator can manage this roster'
      using errcode = '42501';
  end if;

  select competition.participants_per_team, competition.pinru_only
    into expected_count, pinru_only_competition
  from public.competitions as competition
  where competition.id = target_competition_id
  for update;

  if not found then
    raise exception 'Competition not found' using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.competition_sessions as session
    where session.competition_id = target_competition_id
  ) then
    raise exception 'The participant roster is locked after the competition starts'
      using errcode = '23514';
  end if;

  selected_count := coalesce(cardinality(target_participant_ids), 0);
  if selected_count > expected_count
    or (
      target_participant_ids is not null
      and array_position(target_participant_ids, null) is not null
    )
  then
    raise exception 'The selected participants exceed the competition quota or contain invalid entries'
      using errcode = '23514';
  end if;

  if selected_count <> (
    select count(distinct participant_id)
    from unnest(coalesce(target_participant_ids, '{}'::uuid[]))
      as selected(participant_id)
  ) then
    raise exception 'A participant can only be selected once for a competition'
      using errcode = '23514';
  end if;

  select count(*)
    into valid_count
  from unnest(coalesce(target_participant_ids, '{}'::uuid[]))
    as selected(participant_id)
  join public.team_members as membership
    on membership.team_id = target_team_id
    and membership.user_id = selected.participant_id
  join public.profiles as profile
    on profile.id = membership.user_id
    and profile.role = 'peserta'
    and profile.is_active;
    -- The Pinru-only rule is checked below so non-Pinru roster picks are rejected.

  if valid_count <> selected_count then
    raise exception 'Every selected participant must be active and belong to this team'
      using errcode = '23514';
  end if;

  if pinru_only_competition and exists (
    select 1
    from unnest(coalesce(target_participant_ids, '{}'::uuid[]))
      as selected(participant_id)
    join public.team_members as membership
      on membership.team_id = target_team_id
      and membership.user_id = selected.participant_id
    where not membership.is_pinru
  ) then
    raise exception 'Only the team leader can be assigned to this competition'
      using errcode = '23514';
  end if;

  delete from public.competition_participants as roster
  where roster.competition_id = target_competition_id
    and roster.team_id = target_team_id;

  insert into public.competition_participants (
    competition_id,
    team_id,
    user_id,
    assigned_by
  )
  select
    target_competition_id,
    target_team_id,
    selected.participant_id,
    auth.uid()
  from unnest(coalesce(target_participant_ids, '{}'::uuid[]))
    as selected(participant_id);
end;
$$;

revoke all on function public.set_competition_roster(text, uuid, uuid[]) from public;
grant execute on function public.set_competition_roster(text, uuid, uuid[])
  to authenticated;

create or replace function public.start_competition_session(
  target_competition_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_count integer;
  pinru_only_competition boolean;
  new_session public.competition_sessions%rowtype;
begin
  if not public.has_role(array['panitia']::public.user_role[])
    or not exists (
      select 1
      from public.panitia_assignments as assignment
      where assignment.panitia_id = (select auth.uid())
        and assignment.competition_id = target_competition_id
    )
  then
    raise exception 'Only assigned panitia can start this competition'
      using errcode = '42501';
  end if;

  select competition.participants_per_team, competition.pinru_only
    into expected_count, pinru_only_competition
  from public.competitions as competition
  where competition.id = target_competition_id
    and competition.is_active
  for update;

  if not found then
    raise exception 'The competition has not been released by the operator'
      using errcode = '23514';
  end if;

  if not exists (select 1 from public.teams) then
    raise exception 'At least one team must be registered before starting'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from public.teams as team
    left join (
      select roster.team_id, count(*) as participant_count
      from public.competition_participants as roster
      join public.profiles as profile
        on profile.id = roster.user_id
        and profile.role = 'peserta'
        and profile.is_active
      join public.team_members as membership
        on membership.team_id = roster.team_id
        and membership.user_id = roster.user_id
        and (
          not pinru_only_competition
          or membership.is_pinru
        )
      where roster.competition_id = target_competition_id
      group by roster.team_id
    ) as roster_count on roster_count.team_id = team.id
    where coalesce(roster_count.participant_count, 0) <> expected_count
  ) then
    raise exception 'Every team must have exactly the required number of assigned participants'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from public.competition_sessions as session
    where session.competition_id = target_competition_id
      and session.ended_at is null
  ) then
    raise exception 'This competition session is already active'
      using errcode = '23505';
  end if;

  insert into public.competition_sessions (
    competition_id,
    session_token,
    started_by
  )
  values (
    target_competition_id,
    gen_random_uuid(),
    (select auth.uid())
  )
  returning * into new_session;

  return jsonb_build_object(
    'id', new_session.id,
    'session_token', new_session.session_token,
    'started_at', new_session.started_at
  );
end;
$$;

revoke all on function public.start_competition_session(text) from public;
grant execute on function public.start_competition_session(text)
  to authenticated;

create or replace function public.end_competition_session(
  target_competition_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_role(array['panitia']::public.user_role[])
    or not exists (
      select 1
      from public.panitia_assignments as assignment
      where assignment.panitia_id = (select auth.uid())
        and assignment.competition_id = target_competition_id
    )
  then
    raise exception 'Only assigned panitia can end this competition'
      using errcode = '42501';
  end if;

  update public.competition_sessions as session
  set ended_by = (select auth.uid()),
      ended_at = now()
  where session.competition_id = target_competition_id
    and session.ended_at is null;

  if not found then
    raise exception 'There is no active session for this competition'
      using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.end_competition_session(text) from public;
grant execute on function public.end_competition_session(text)
  to authenticated;

create or replace function public.check_in_competition(
  target_session_token uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_session public.competition_sessions%rowtype;
  registered_team_id uuid;
begin
  if auth.uid() is null
    or not public.has_role(array['peserta']::public.user_role[])
  then
    raise exception 'An active participant account is required'
      using errcode = '42501';
  end if;

  select session.*
    into active_session
  from public.competition_sessions as session
  where session.session_token = target_session_token
    and session.ended_at is null
  for update;

  if not found then
    raise exception 'This QR code is expired or the session has ended'
      using errcode = 'P0002';
  end if;

  select roster.team_id
    into registered_team_id
  from public.competition_participants as roster
  join public.team_members as membership
    on membership.team_id = roster.team_id
    and membership.user_id = roster.user_id
  join public.profiles as profile
    on profile.id = roster.user_id
    and profile.role = 'peserta'
    and profile.is_active
  where roster.competition_id = active_session.competition_id
    and roster.user_id = (select auth.uid());

  if not found then
    raise exception 'This participant is not assigned to the competition'
      using errcode = '42501';
  end if;

  insert into public.competition_checkins (
    competition_id,
    team_id,
    session_id,
    scanned_by
  )
  values (
    active_session.competition_id,
    registered_team_id,
    active_session.id,
    (select auth.uid())
  )
  on conflict (competition_id, team_id)
  do update set
    session_id = excluded.session_id,
    scanned_by = excluded.scanned_by,
    scanned_at = now();

  insert into public.attendance (
    competition_id,
    team_id,
    present,
    recorded_by
  )
  values (
    active_session.competition_id,
    registered_team_id,
    true,
    (select auth.uid())
  )
  on conflict (competition_id, team_id)
  do update set
    present = true,
    recorded_by = excluded.recorded_by,
    updated_at = now();

  return jsonb_build_object(
    'competition_id', active_session.competition_id,
    'team_id', registered_team_id
  );
end;
$$;

revoke all on function public.check_in_competition(uuid) from anon, public;
grant execute on function public.check_in_competition(uuid)
  to authenticated;

create or replace function public.validate_competition_criteria()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  criterion jsonb;
  criterion_id text;
  criterion_name text;
  criterion_weight numeric;
  total_weight numeric := 0;
  criterion_ids text[] := '{}'::text[];
begin
  if new.task_type = 'cbt' or jsonb_array_length(new.criteria) = 0 then
    return new;
  end if;

  for criterion in
    select item.value from jsonb_array_elements(new.criteria) as item
  loop
    criterion_id := criterion ->> 'id';
    criterion_name := criterion ->> 'name';
    if criterion_id is null or length(trim(criterion_id)) = 0
      or criterion_name is null or length(trim(criterion_name)) = 0
      or jsonb_typeof(criterion -> 'weight') is distinct from 'number'
    then
      raise exception 'Every scoring criterion requires an id, name, and numeric weight'
        using errcode = '23514';
    end if;

    if criterion_id = any(criterion_ids) then
      raise exception 'Scoring criterion ids must be unique'
        using errcode = '23514';
    end if;

    criterion_weight := (criterion ->> 'weight')::numeric;
    if criterion_weight < 0 or criterion_weight > 100 then
      raise exception 'Each scoring criterion weight must be between 0 and 100'
        using errcode = '23514';
    end if;

    criterion_ids := array_append(criterion_ids, criterion_id);
    total_weight := total_weight + criterion_weight;
  end loop;

  if total_weight <> 100 then
    raise exception 'Scoring criterion weights must total 100'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_competition_criteria() from public;

create trigger competitions_validate_criteria_weights
  before insert or update of criteria, task_type on public.competitions
  for each row execute function public.validate_competition_criteria();

create or replace function public.validate_competition_score()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  competition_criteria jsonb;
  criterion jsonb;
  criterion_id text;
  criterion_score numeric;
  criterion_weight numeric;
  total_score numeric := 0;
begin
  select competition.criteria
    into competition_criteria
  from public.competitions as competition
  where competition.id = new.competition_id;

  if competition_criteria is null then
    raise exception 'Competition not found' using errcode = '23503';
  end if;

  if jsonb_array_length(competition_criteria) = 0 then
    if new.criterion_scores <> '{}'::jsonb or new.score_value > 100 then
      raise exception 'This competition accepts a single score from 0 to 100'
        using errcode = '23514';
    end if;
    return new;
  end if;

  if jsonb_object_length(new.criterion_scores)
      <> jsonb_array_length(competition_criteria) then
    raise exception 'Every competition criterion must have exactly one score'
      using errcode = '23514';
  end if;

  for criterion in
    select item.value
    from jsonb_array_elements(competition_criteria) as item
  loop
    criterion_id := criterion ->> 'id';
    if criterion_id is null
      or length(trim(criterion_id)) = 0
      or jsonb_typeof(new.criterion_scores -> criterion_id)
        is distinct from 'number'
    then
      raise exception 'Competition criterion scores are invalid'
        using errcode = '23514';
    end if;

    criterion_score := (new.criterion_scores ->> criterion_id)::numeric;
    criterion_weight := (criterion ->> 'weight')::numeric;
    if criterion_score < 0 or criterion_score > criterion_weight then
      raise exception 'Each criterion score must be within its assigned weight'
        using errcode = '23514';
    end if;

    total_score := total_score + criterion_score;
  end loop;

  if new.score_value <> total_score then
    raise exception 'Total score must equal the sum of criterion scores'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_competition_score() from public;

drop policy "Users see published or team scores" on public.scores;
create policy "Users see published or team scores"
  on public.scores for select to anon, authenticated
  using (
    (
      status = 'approved'
      and exists (
        select 1
        from public.event_settings as settings
        where settings.id
          and (settings.leaderboard_published or settings.certificates_published)
      )
    )
    or public.is_team_member(team_id)
    or public.has_role(array['operator']::public.user_role[])
    or (
      public.can_judge_competition(competition_id)
      and exists (
        select 1
        from public.competition_checkins as checkin
        where checkin.competition_id = scores.competition_id
          and checkin.team_id = scores.team_id
      )
    )
  );

drop policy "Assigned judges submit scores" on public.scores;
create policy "Assigned judges submit scores"
  on public.scores for insert to authenticated
  with check (
    public.has_role(array['juri']::public.user_role[])
    and public.can_judge_competition(competition_id)
    and status in ('draft', 'pending_review')
    and juri_id = (select auth.uid())
    and exists (
      select 1
      from public.competition_checkins as checkin
      where checkin.competition_id = scores.competition_id
        and checkin.team_id = scores.team_id
    )
  );

drop policy "Assigned judges revise scores" on public.scores;
create policy "Assigned judges revise scores"
  on public.scores for update to authenticated
  using (
    public.has_role(array['juri']::public.user_role[])
    and public.can_judge_competition(competition_id)
    and status in ('draft', 'pending_review', 'revision_needed')
    and juri_id = (select auth.uid())
    and exists (
      select 1
      from public.competition_checkins as checkin
      where checkin.competition_id = scores.competition_id
        and checkin.team_id = scores.team_id
    )
  )
  with check (
    public.has_role(array['juri']::public.user_role[])
    and public.can_judge_competition(competition_id)
    and status in ('draft', 'pending_review')
    and juri_id = (select auth.uid())
    and exists (
      select 1
      from public.competition_checkins as checkin
      where checkin.competition_id = scores.competition_id
        and checkin.team_id = scores.team_id
    )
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
      and es.id
      and es.leaderboard_published
    );
$$;

revoke all on function public.get_workspace_scores() from public;
grant execute on function public.get_workspace_scores() to anon, authenticated;

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'competition_checkins'
  ) then
    alter publication supabase_realtime
      add table public.competition_checkins;
  end if;
end;
$$;