create or replace function public.submit_cbt_answers(
  target_attempt_id uuid,
  selected_answers jsonb
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt_record public.cbt_attempts%rowtype;
begin
  if auth.uid() is null
    or not public.can_access_cbt_attempt(target_attempt_id)
  then
    raise exception 'CBT attempt not found or account is not authorized'
      using errcode = '42501';
  end if;

  select attempt.*
    into attempt_record
    from public.cbt_attempts as attempt
    where attempt.id = target_attempt_id
      and public.can_access_cbt_attempt(attempt.id)
    for update;

  if not found then
    raise exception 'CBT attempt not found or account is not authorized'
      using errcode = 'P0002';
  end if;
  if attempt_record.deadline_at is null
    or attempt_record.deadline_at <= clock_timestamp() then
    raise exception 'The CBT deadline has passed'
      using errcode = '55000';
  end if;
  if attempt_record.locked_at is not null then
    raise exception 'The CBT attempt is locked until Panitia authorizes continuation'
      using errcode = '55000';
  end if;
  if jsonb_typeof(selected_answers) is distinct from 'object' then
    raise exception 'CBT answers must be a JSON object'
      using errcode = '22023';
  end if;

  update public.cbt_attempts as attempt
  set answers = selected_answers,
      answer_revision = attempt.answer_revision + 1
  where attempt.id = target_attempt_id;

  return public.finalize_cbt_attempt_internal(
    target_attempt_id,
    selected_answers
  );
end;
$$;