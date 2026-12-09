create or replace function private.has_public_competition_result(
  target_team_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.scores as score
    where score.team_id = target_team_id
      and score.status = 'approved'
      and private.competition_scores_are_public(
        score.competition_id,
        score.team_id
      )
  );
$$;

revoke all on function private.has_public_competition_result(uuid)
  from public;
grant execute on function private.has_public_competition_result(uuid)
  to anon, authenticated;

drop policy if exists "Published teams are public" on public.teams;
create policy "Published teams are public"
  on public.teams for select to anon, authenticated
  using (
    exists (
      select 1
      from public.event_settings as settings
      where settings.id and settings.leaderboard_published
    )
    or private.has_public_competition_result(id)
    or public.is_team_member(id)
    or public.has_role(array['operator', 'panitia', 'juri']::public.user_role[])
  );