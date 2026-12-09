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
    or public.can_access_companion_team(id)
    or public.has_role(array['operator', 'panitia', 'juri']::public.user_role[])
  );