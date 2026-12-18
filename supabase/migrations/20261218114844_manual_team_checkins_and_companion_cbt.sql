alter table public.competition_sessions
  add column session_code text;

update public.competition_sessions
set session_code = pg_catalog.upper(
  pg_catalog.substr(
    pg_catalog.replace(session_token::text, '-', ''),
    1,
    12
  )
);

alter table public.competition_sessions
  alter column session_code set not null,
  add constraint competition_sessions_session_code_format
    check (session_code ~ '^[0-9A-F]{12}$');

create unique index competition_sessions_session_code_idx
  on public.competition_sessions(session_code);

create or replace function public.get_companion_cbt_team_id(
  target_competition_id text
)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  assigned_team_id uuid;
begin
  if auth.uid() is null
    or not public.has_role(array['pendamping_regu']::public.user_role[])
  then
    raise exception 'An active team companion account is required'
      using errcode = '42501';
  end if;

  select team.id
    into assigned_team_id
    from public.teams as team
    join public.profiles as companion
      on companion.id = team.pendamping_id
    join public.competitions as competition
      on competition.id = target_competition_id
    where team.pendamping_id = (select auth.uid())
      and companion.role = 'pendamping_regu'
      and companion.is_active
      and competition.task_type = 'cbt';

  if not found then
    raise exception 'This companion is not assigned to a team for this CBT'
      using errcode = '42501';
  end if;

  return assigned_team_id;
end;
$$;

revoke all on function public.get_companion_cbt_team_id(text)
  from public, anon, authenticated;

create or replace function public.can_access_cbt_attempt(
  target_attempt_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cbt_attempts as attempt
    join public.teams as team
      on team.id = attempt.team_id
    join public.profiles as account
      on account.id = (select auth.uid())
    left join public.team_members as membership
      on membership.team_id = attempt.team_id
      and membership.user_id = account.id
    where attempt.id = target_attempt_id
      and attempt.started_by = account.id
      and account.is_active
      and (
        (
          account.role = 'pendamping_regu'
          and team.pendamping_id = account.id
        )
        or (
          account.role = 'peserta'
          and membership.is_pinru
        )
      )
  );
$$;

revoke all on function public.can_access_cbt_attempt(uuid)
  from public, anon, authenticated;

create or replace function public.start_competition_session(
  target_competition_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_session public.competition_sessions%rowtype;
  new_session_token uuid := gen_random_uuid();
  new_session_code text;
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

  perform 1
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
    from public.competition_sessions as session
    where session.competition_id = target_competition_id
      and session.ended_at is null
  ) then
    raise exception 'This competition session is already active'
      using errcode = '23505';
  end if;

  new_session_code := pg_catalog.upper(
    pg_catalog.substr(
      pg_catalog.replace(new_session_token::text, '-', ''),
      1,
      12
    )
  );

  insert into public.competition_sessions (
    competition_id,
    session_token,
    session_code,
    started_by
  )
  values (
    target_competition_id,
    new_session_token,
    new_session_code,
    (select auth.uid())
  )
  returning * into new_session;

  return jsonb_build_object(
    'id', new_session.id,
    'session_token', new_session.session_token,
    'session_code', new_session.session_code,
    'started_at', new_session.started_at
  );
end;
$$;

create or replace function public.set_competition_team_checkin(
  target_competition_id text,
  target_team_id uuid,
  should_be_present boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_session_id uuid;
  target_task_type public.task_type;
begin
  if auth.uid() is null
    or not public.has_role(array['panitia']::public.user_role[])
    or not exists (
      select 1
      from public.profiles as account
      where account.id = (select auth.uid())
        and account.role = 'panitia'
        and account.is_active
    )
    or not exists (
      select 1
      from public.panitia_assignments as assignment
      where assignment.panitia_id = (select auth.uid())
        and assignment.competition_id = target_competition_id
    )
  then
    raise exception 'Only assigned panitia can manage team attendance'
      using errcode = '42501';
  end if;

  select session.id, competition.task_type
    into active_session_id, target_task_type
    from public.competition_sessions as session
    join public.competitions as competition
      on competition.id = session.competition_id
    where session.competition_id = target_competition_id
      and session.ended_at is null
      and competition.is_active
    for update of session;

  if not found then
    raise exception 'There is no active session for this competition'
      using errcode = 'P0002';
  end if;

  if target_task_type = 'cbt' then
    raise exception 'CBT attendance is recorded when the companion enters its session code'
      using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      target_competition_id || ':' || target_team_id::text,
      0
    )
  );

  if should_be_present then
    insert into public.competition_checkins (
      competition_id,
      team_id,
      session_id,
      scanned_by
    )
    values (
      target_competition_id,
      target_team_id,
      active_session_id,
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
      target_competition_id,
      target_team_id,
      true,
      (select auth.uid())
    )
    on conflict (competition_id, team_id)
    do update set
      present = true,
      recorded_by = excluded.recorded_by,
      updated_at = now();

    return active_session_id;
  end if;

  if exists (
    select 1
    from public.scores as score
    where score.competition_id = target_competition_id
      and score.team_id = target_team_id
  ) then
    raise exception 'A team cannot be marked absent after judging has started'
      using errcode = '23514';
  end if;

  delete from public.competition_checkins as checkin
  where checkin.competition_id = target_competition_id
    and checkin.team_id = target_team_id;

  update public.attendance as attendance_record
  set present = false,
      recorded_by = (select auth.uid()),
      updated_at = now()
  where attendance_record.competition_id = target_competition_id
    and attendance_record.team_id = target_team_id;

  return null;
end;
$$;

revoke all on function public.set_competition_team_checkin(text, uuid, boolean)
  from public;
grant execute on function public.set_competition_team_checkin(text, uuid, boolean)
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
  select session.*
    into active_session
    from public.competition_sessions as session
    join public.competitions as competition
      on competition.id = session.competition_id
    where session.session_token = target_session_token
      and session.ended_at is null
      and competition.task_type = 'cbt'
      and competition.is_active
    for update of session;

  if not found then
    raise exception 'This CBT session code is invalid or the session has ended'
      using errcode = 'P0002';
  end if;

  registered_team_id := public.get_companion_cbt_team_id(
    active_session.competition_id
  );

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

  perform public.start_cbt_attempt(active_session.competition_id);

  return jsonb_build_object(
    'competition_id', active_session.competition_id,
    'team_id', registered_team_id,
    'session_id', active_session.id
  );
end;
$$;

revoke all on function public.check_in_competition(uuid)
  from public, anon;
grant execute on function public.check_in_competition(uuid)
  to authenticated;

create or replace function public.check_in_competition_code(
  target_session_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_code text;
  active_session_token uuid;
begin
  if auth.uid() is null
    or not public.has_role(array['pendamping_regu']::public.user_role[])
  then
    raise exception 'An active team companion account is required'
      using errcode = '42501';
  end if;

  normalized_code := pg_catalog.upper(
    pg_catalog.regexp_replace(
      pg_catalog.btrim(target_session_code),
      '[-[:space:]]',
      '',
      'g'
    )
  );
  if normalized_code is null
    or normalized_code !~ '^[0-9A-F]{12}$'
  then
    raise exception 'Kode sesi tidak valid'
      using errcode = '22023';
  end if;

  select session.session_token
    into active_session_token
    from public.competition_sessions as session
    join public.competitions as competition
      on competition.id = session.competition_id
    where session.session_code = normalized_code
      and session.ended_at is null
      and competition.task_type = 'cbt'
      and competition.is_active;

  if not found then
    raise exception 'Kode sesi tidak ditemukan atau sesi CBT sudah berakhir'
      using errcode = 'P0002';
  end if;

  return public.check_in_competition(active_session_token);
end;
$$;

revoke all on function public.check_in_competition_code(text)
  from public, anon;
grant execute on function public.check_in_competition_code(text)
  to authenticated;

create or replace function public.start_cbt_attempt(
  target_competition_id text
)
returns table (
  attempt_id uuid,
  question_id uuid,
  "position" integer,
  prompt text,
  options text[]
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned_team_id uuid;
  current_question_set uuid;
  current_attempt_id uuid;
  current_duration integer;
  attempt_owner_id uuid;
begin
  assigned_team_id := public.get_companion_cbt_team_id(
    target_competition_id
  );

  select competition.current_question_set_id,
         competition.cbt_duration_minutes
    into current_question_set, current_duration
    from public.competitions as competition
    where competition.id = target_competition_id
      and competition.task_type = 'cbt'
      and competition.is_active
    for share;

  if not found then
    raise exception 'This CBT competition is not currently released'
      using errcode = '55000';
  end if;

  if not exists (
    select 1
    from public.competition_checkins as checkin
    join public.competition_sessions as session
      on session.id = checkin.session_id
    where checkin.competition_id = target_competition_id
      and checkin.team_id = assigned_team_id
      and session.ended_at is null
  ) then
    raise exception 'Enter the active CBT session code before starting the attempt'
      using errcode = '42501';
  end if;

  if current_duration is null or current_duration <= 0 then
    raise exception 'The operator must configure a CBT duration first'
      using errcode = '55000';
  end if;

  if current_question_set is null or not exists (
    select 1
    from public.cbt_questions as question
    where question.question_set_id = current_question_set
  ) then
    raise exception 'This CBT competition has no available questions'
      using errcode = '55000';
  end if;

  if exists (
    select 1
    from public.submissions as submission
    where submission.competition_id = target_competition_id
      and submission.team_id = assigned_team_id
  ) then
    raise exception 'This team has already submitted its CBT answers'
      using errcode = '23505';
  end if;

  insert into public.cbt_attempts (
    competition_id,
    team_id,
    question_set_id,
    started_by,
    deadline_at
  )
  values (
    target_competition_id,
    assigned_team_id,
    current_question_set,
    (select auth.uid()),
    clock_timestamp() + make_interval(mins => current_duration)
  )
  on conflict (competition_id, team_id) do nothing;

  update public.cbt_attempts as attempt
  set deadline_at = attempt.started_at
    + make_interval(mins => current_duration)
  where attempt.competition_id = target_competition_id
    and attempt.team_id = assigned_team_id
    and attempt.deadline_at is null;

  select attempt.id, attempt.started_by
    into current_attempt_id, attempt_owner_id
    from public.cbt_attempts as attempt
    where attempt.competition_id = target_competition_id
      and attempt.team_id = assigned_team_id;

  if attempt_owner_id is distinct from (select auth.uid()) then
    raise exception 'This team already has a CBT attempt owned by another account'
      using errcode = '23505';
  end if;

  return query
    select
      current_attempt_id,
      question.id,
      question.position,
      question.prompt,
      question.options
    from public.cbt_questions as question
    where question.question_set_id = current_question_set
    order by question.position;
end;
$$;

revoke all on function public.start_cbt_attempt(text)
  from public, anon, authenticated;

create or replace function public.get_cbt_attempt_state(
  target_competition_id text
)
returns table (
  attempt_id uuid,
  answers jsonb,
  answer_revision integer,
  deadline_at timestamptz,
  violation_count integer,
  locked_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not (
      public.has_role(array['pendamping_regu']::public.user_role[])
      or public.has_role(array['peserta']::public.user_role[])
    )
  then
    raise exception 'An active team CBT account is required'
      using errcode = '42501';
  end if;

  return query
    select attempt.id,
           attempt.answers,
           attempt.answer_revision,
           attempt.deadline_at,
           attempt.violation_count,
           attempt.locked_at
    from public.cbt_attempts as attempt
    where attempt.competition_id = target_competition_id
      and public.can_access_cbt_attempt(attempt.id);
end;
$$;

create or replace function public.get_cbt_attempt_questions(
  target_competition_id text
)
returns table (
  attempt_id uuid,
  question_id uuid,
  "position" integer,
  prompt text,
  options text[]
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
    or not (
      public.has_role(array['pendamping_regu']::public.user_role[])
      or public.has_role(array['peserta']::public.user_role[])
    )
  then
    raise exception 'An active team CBT account is required'
      using errcode = '42501';
  end if;

  return query
    select attempt.id,
           question.id,
           question.position,
           question.prompt,
           question.options
    from public.cbt_attempts as attempt
    join public.cbt_questions as question
      on question.question_set_id = attempt.question_set_id
    where attempt.competition_id = target_competition_id
      and public.can_access_cbt_attempt(attempt.id)
      and not exists (
        select 1
        from public.submissions as submission
        where submission.cbt_attempt_id = attempt.id
      )
    order by question.position;
end;
$$;

create or replace function public.save_cbt_answers(
  target_attempt_id uuid,
  selected_answers jsonb,
  client_revision integer
)
returns integer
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

  if jsonb_typeof(selected_answers) is distinct from 'object'
    or client_revision is null
    or client_revision < 0 then
    raise exception 'CBT answers or revision are invalid'
      using errcode = '22023';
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
  if exists (
    select 1
    from public.submissions as submission
    where submission.cbt_attempt_id = target_attempt_id
  ) then
    raise exception 'This CBT attempt has already been submitted'
      using errcode = '23505';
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

  if exists (
    select 1
    from jsonb_each(selected_answers) as answer(key, value)
    where answer.key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) then
    raise exception 'An answer references an invalid question'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_each(selected_answers) as answer(key, value)
    where not exists (
      select 1
      from public.cbt_questions as question
      where question.id = answer.key::uuid
        and question.question_set_id = attempt_record.question_set_id
    )
  ) then
    raise exception 'An answer references a question outside this CBT attempt'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_each(selected_answers) as answer(key, value)
    where jsonb_typeof(answer.value) is distinct from 'number'
      or answer.value #>> '{}' !~ '^[1-4]$'
  ) then
    raise exception 'Every answer must select one of the four options'
      using errcode = '22023';
  end if;

  if client_revision < attempt_record.answer_revision
    or (
      client_revision = attempt_record.answer_revision
      and selected_answers is distinct from attempt_record.answers
    ) then
    raise exception 'A newer CBT answer revision is already saved'
      using errcode = '40001';
  end if;

  if client_revision > attempt_record.answer_revision then
    update public.cbt_attempts as attempt
    set answers = selected_answers,
        answer_revision = client_revision
    where attempt.id = target_attempt_id
    returning attempt.answer_revision into attempt_record.answer_revision;
  end if;

  return attempt_record.answer_revision;
end;
$$;

create or replace function public.record_cbt_tab_violation(
  target_attempt_id uuid
)
returns table (
  violation_count integer,
  locked_at timestamptz
)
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
    or attempt_record.deadline_at <= clock_timestamp()
    or exists (
      select 1
      from public.submissions as submission
      where submission.cbt_attempt_id = target_attempt_id
    ) then
    raise exception 'The CBT attempt is no longer active'
      using errcode = '55000';
  end if;

  return query
    update public.cbt_attempts as attempt
    set violation_count = attempt.violation_count + 1,
        locked_at = case
          when attempt.violation_count + 1 >= 3
            then coalesce(attempt.locked_at, clock_timestamp())
          else attempt.locked_at
        end
    where attempt.id = target_attempt_id
    returning attempt.violation_count, attempt.locked_at;
end;
$$;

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
  total_questions integer;
  submitted_answer_count integer;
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

  select count(*)
    into total_questions
    from public.cbt_questions as question
    where question.question_set_id = attempt_record.question_set_id;

  select count(*)::integer
    into submitted_answer_count
    from pg_catalog.jsonb_object_keys(selected_answers);

  if total_questions = 0
    or submitted_answer_count <> total_questions then
    raise exception 'Submit exactly one answer for every CBT question'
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

create or replace function public.finalize_cbt_attempt_at_deadline(
  target_attempt_id uuid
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
    or attempt_record.deadline_at > clock_timestamp() then
    raise exception 'The CBT deadline has not passed'
      using errcode = '55000';
  end if;

  return public.finalize_cbt_attempt_internal(
    target_attempt_id,
    attempt_record.answers
  );
end;
$$;

drop policy if exists "Operators and assigned panitia read competition sessions"
  on public.competition_sessions;
drop policy if exists "Assigned staff read competition sessions"
  on public.competition_sessions;
create policy "Assigned staff read competition sessions"
  on public.competition_sessions for select to authenticated
  using (
    public.has_role(array['operator']::public.user_role[])
    or public.can_judge_competition(competition_id)
    or exists (
      select 1
      from public.panitia_assignments as assignment
      where assignment.competition_id = competition_sessions.competition_id
        and assignment.panitia_id = (select auth.uid())
    )
  );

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
          and checkin.session_id = (
            select session.id
            from public.competition_sessions as session
            where session.competition_id = scores.competition_id
            order by session.started_at desc, session.id desc
            limit 1
          )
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
        and checkin.session_id = (
          select session.id
          from public.competition_sessions as session
          where session.competition_id = scores.competition_id
          order by session.started_at desc, session.id desc
          limit 1
        )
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
        and checkin.session_id = (
          select session.id
          from public.competition_sessions as session
          where session.competition_id = scores.competition_id
          order by session.started_at desc, session.id desc
          limit 1
        )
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
        and checkin.session_id = (
          select session.id
          from public.competition_sessions as session
          where session.competition_id = scores.competition_id
          order by session.started_at desc, session.id desc
          limit 1
        )
    )
  );

create or replace function public.lock_current_team_checkin_for_jury_score()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.juri_id is null
    or not public.has_role(array['juri']::public.user_role[])
  then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      new.competition_id || ':' || new.team_id::text,
      0
    )
  );

  if not exists (
    select 1
    from public.competition_checkins as checkin
    where checkin.competition_id = new.competition_id
      and checkin.team_id = new.team_id
      and checkin.session_id = (
        select session.id
        from public.competition_sessions as session
        where session.competition_id = new.competition_id
        order by session.started_at desc, session.id desc
        limit 1
      )
  ) then
    raise exception 'A team must be marked present before it can be judged'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.lock_current_team_checkin_for_jury_score()
  from public;
drop trigger if exists scores_require_current_team_checkin on public.scores;
create trigger scores_require_current_team_checkin
  before insert or update on public.scores
  for each row execute function public.lock_current_team_checkin_for_jury_score();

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
          and checkin.session_id = (
            select session.id
            from public.competition_sessions as session
            where session.competition_id = sc.competition_id
            order by session.started_at desc, session.id desc
            limit 1
          )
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

drop policy "Users see relevant submissions" on public.submissions;
create policy "Users see relevant submissions"
  on public.submissions for select to authenticated
  using (
    public.is_team_member(team_id)
    or (
      cbt_attempt_id is not null
      and public.can_access_companion_team(team_id)
    )
    or public.can_judge_competition(competition_id)
    or public.has_role(array['operator']::public.user_role[])
    or exists (
      select 1
      from public.panitia_assignments as assignment
      where assignment.panitia_id = (select auth.uid())
        and assignment.competition_id = submissions.competition_id
    )
  );

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'competition_sessions'
  ) then
    alter publication supabase_realtime
      add table public.competition_sessions;
  end if;
end;
$$;