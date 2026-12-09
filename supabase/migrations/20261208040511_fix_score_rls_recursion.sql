create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.competition_scores_are_public(
  target_competition_id text,
  target_team_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    not exists (
      select 1
      from public.scores as incomplete
      where incomplete.competition_id = target_competition_id
        and incomplete.team_id = target_team_id
        and incomplete.status <> 'approved'
    )
    and (
      exists (
        select 1
        from public.event_settings as settings
        where settings.id
          and (settings.leaderboard_published or settings.certificates_published)
      )
      or exists (
        select 1
        from public.competitions as competition
        where competition.id = target_competition_id
          and competition.leaderboard_published
      )
    );
$$;

revoke all on function private.competition_scores_are_public(text, uuid)
  from public;
grant execute on function private.competition_scores_are_public(text, uuid)
  to anon, authenticated;

drop policy if exists "Users see published or team scores" on public.scores;
create policy "Users see published or team scores"
  on public.scores for select to anon, authenticated
  using (
    (
      status = 'approved'
      and private.competition_scores_are_public(competition_id, team_id)
    )
    or public.is_team_member(team_id)
    or public.can_judge_competition(competition_id)
    or public.has_role(array['operator']::public.user_role[])
  );