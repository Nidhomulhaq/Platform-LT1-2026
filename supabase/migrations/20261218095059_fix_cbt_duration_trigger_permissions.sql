create or replace function public.validate_cbt_duration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.task_type = 'cbt'
    and new.is_active
    and new.cbt_duration_minutes is null then
    raise exception 'Set the CBT duration before releasing this competition'
      using errcode = '23514';
  end if;

  if tg_op = 'UPDATE'
    and old.cbt_duration_minutes is distinct from new.cbt_duration_minutes
    and exists (
      select 1
      from public.cbt_attempts as attempt
      where attempt.competition_id = old.id
        and attempt.deadline_at > now()
        and not exists (
          select 1
          from public.submissions as submission
          where submission.cbt_attempt_id = attempt.id
        )
    ) then
    raise exception 'CBT duration cannot change while an attempt is in progress'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_cbt_duration()
  from public, anon, authenticated;