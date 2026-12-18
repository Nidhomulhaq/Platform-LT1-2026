revoke all on function public.start_competition_session(text)
  from public, anon;
grant execute on function public.start_competition_session(text)
  to authenticated;
