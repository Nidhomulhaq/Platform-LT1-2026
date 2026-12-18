create or replace function public.get_cbt_proctor_attempts(
  target_competition_id text
)
returns table (
  attempt_id uuid,
  team_id uuid,
  team_name text,
  started_at timestamptz,
  deadline_at timestamptz,
  violation_count integer,
  locked_at timestamptz,
  question_count integer,
  answered_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not public.has_role(array['panitia']::public.user_role[])
    or not exists (
      select 1
      from public.profiles as profile
      where profile.id = auth.uid()
        and profile.role = 'panitia'
        and profile.is_active
    ) then
    raise exception 'Only Panitia can view CBT supervision'
      using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.panitia_assignments as assignment
    where assignment.panitia_id = auth.uid()
      and assignment.competition_id = target_competition_id
  ) then
    raise exception 'Panitia is not assigned to this competition'
      using errcode = '42501';
  end if;

  return query
    select attempt.id,
           attempt.team_id,
           team.name,
           attempt.started_at,
           attempt.deadline_at,
           attempt.violation_count,
           attempt.locked_at,
           question_counts.total_questions,
           (
             select count(*)::integer
             from pg_catalog.jsonb_object_keys(attempt.answers)
           )
    from public.cbt_attempts as attempt
    join public.teams as team on team.id = attempt.team_id
    join lateral (
      select count(*)::integer as total_questions
      from public.cbt_questions as question
      where question.question_set_id = attempt.question_set_id
    ) as question_counts on true
    where attempt.competition_id = target_competition_id
      and attempt.deadline_at > clock_timestamp()
      and not exists (
        select 1
        from public.submissions as submission
        where submission.cbt_attempt_id = attempt.id
      )
    order by attempt.deadline_at, team.name;
end;
$$;