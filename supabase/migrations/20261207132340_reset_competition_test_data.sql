create or replace function public.get_competition_reset_summary(
  target_competition_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  score_count bigint;
  cbt_attempt_count bigint;
  submission_count bigint;
  attendance_count bigint;
  qr_checkin_count bigint;
  qr_session_count bigint;
begin
  if auth.uid() is null
    or not public.has_role(array['operator']::public.user_role[])
  then
    raise exception 'Only an authenticated operator can inspect reset data'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.competitions as competition
    where competition.id = target_competition_id
  ) then
    raise exception 'Competition not found' using errcode = 'P0002';
  end if;

  select count(*) into score_count
  from public.scores as score
  where score.competition_id = target_competition_id;

  select count(*) into cbt_attempt_count
  from public.cbt_attempts as attempt
  where attempt.competition_id = target_competition_id;

  select count(*) into submission_count
  from public.submissions as submission
  where submission.competition_id = target_competition_id;

  select count(*) into attendance_count
  from public.attendance as attendance_record
  where attendance_record.competition_id = target_competition_id;

  select count(*) into qr_checkin_count
  from public.competition_checkins as checkin
  where checkin.competition_id = target_competition_id;

  select count(*) into qr_session_count
  from public.competition_sessions as session
  where session.competition_id = target_competition_id;

  return jsonb_build_object(
    'scores', score_count,
    'cbtAttempts', cbt_attempt_count,
    'submissions', submission_count,
    'attendance', attendance_count,
    'qrCheckins', qr_checkin_count,
    'qrSessions', qr_session_count
  );
end;
$$;

revoke all on function public.get_competition_reset_summary(text)
  from public, anon;
grant execute on function public.get_competition_reset_summary(text)
  to authenticated;

create or replace function public.reset_competition_test_data(
  target_competition_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_scores bigint;
  deleted_cbt_attempts bigint;
  deleted_submissions bigint;
  deleted_attendance bigint;
  deleted_qr_checkins bigint;
  deleted_qr_sessions bigint;
begin
  if auth.uid() is null
    or not public.has_role(array['operator']::public.user_role[])
  then
    raise exception 'Only an authenticated operator can reset competition data'
      using errcode = '42501';
  end if;

  perform 1
  from public.competitions as competition
  where competition.id = target_competition_id
  for update;
  if not found then
    raise exception 'Competition not found' using errcode = 'P0002';
  end if;

  delete from public.scores as score
  where score.competition_id = target_competition_id;
  get diagnostics deleted_scores = row_count;

  delete from public.submissions as submission
  where submission.competition_id = target_competition_id;
  get diagnostics deleted_submissions = row_count;

  delete from public.cbt_attempts as attempt
  where attempt.competition_id = target_competition_id;
  get diagnostics deleted_cbt_attempts = row_count;

  delete from public.attendance as attendance_record
  where attendance_record.competition_id = target_competition_id;
  get diagnostics deleted_attendance = row_count;

  delete from public.competition_checkins as checkin
  where checkin.competition_id = target_competition_id;
  get diagnostics deleted_qr_checkins = row_count;

  delete from public.competition_sessions as session
  where session.competition_id = target_competition_id;
  get diagnostics deleted_qr_sessions = row_count;

  return jsonb_build_object(
    'scores', deleted_scores,
    'cbtAttempts', deleted_cbt_attempts,
    'submissions', deleted_submissions,
    'attendance', deleted_attendance,
    'qrCheckins', deleted_qr_checkins,
    'qrSessions', deleted_qr_sessions
  );
end;
$$;

revoke all on function public.reset_competition_test_data(text)
  from public, anon;
grant execute on function public.reset_competition_test_data(text)
  to authenticated;