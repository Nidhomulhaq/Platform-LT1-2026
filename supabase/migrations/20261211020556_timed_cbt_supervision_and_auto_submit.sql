create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

alter table public.competitions
  add column cbt_duration_minutes integer,
  add constraint competitions_cbt_duration_positive
    check (cbt_duration_minutes is null or cbt_duration_minutes > 0);

alter table public.cbt_attempts
  add column answers jsonb not null default '{}'::jsonb,
  add column answer_revision integer not null default 0
    check (answer_revision >= 0),
  add column violation_count integer not null default 0
    check (violation_count >= 0),
  add column locked_at timestamptz,
  add column deadline_at timestamptz,
  add constraint cbt_attempts_answers_object
    check (jsonb_typeof(answers) = 'object');

create index cbt_attempts_deadline_at_idx
  on public.cbt_attempts(deadline_at)
  where deadline_at is not null;

create or replace function public.validate_cbt_duration()
returns trigger
language plpgsql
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

create trigger competitions_validate_cbt_duration
  before insert or update on public.competitions
  for each row execute function public.validate_cbt_duration();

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
  current_question_set uuid;
  participant_team_id uuid;
  current_attempt_id uuid;
  current_duration integer;
begin
  if auth.uid() is null
    or not public.has_role(array['peserta']::public.user_role[]) then
    raise exception 'Only active participants can start a CBT attempt'
      using errcode = '42501';
  end if;

  select tm.team_id
    into participant_team_id
    from public.team_members as tm
    join public.profiles as profile on profile.id = tm.user_id
    where tm.user_id = auth.uid()
      and tm.is_pinru
      and profile.role = 'peserta'
      and profile.is_active;

  if not found then
    raise exception 'Only the active Pinru can start the team CBT'
      using errcode = '42501';
  end if;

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
      and submission.team_id = participant_team_id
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
    participant_team_id,
    current_question_set,
    auth.uid(),
    clock_timestamp() + make_interval(mins => current_duration)
  )
  on conflict (competition_id, team_id) do nothing;

  update public.cbt_attempts as attempt
  set deadline_at = attempt.started_at
    + make_interval(mins => current_duration)
  where attempt.competition_id = target_competition_id
    and attempt.team_id = participant_team_id
    and attempt.deadline_at is null;

  select attempt.id
    into current_attempt_id
    from public.cbt_attempts as attempt
    where attempt.competition_id = target_competition_id
      and attempt.team_id = participant_team_id;

  return query
    select
      current_attempt_id,
      question.id,
      question.position,
      question.prompt,
      question.options
    from public.cbt_questions as question
    join public.cbt_attempts as attempt
      on attempt.question_set_id = question.question_set_id
    where attempt.id = current_attempt_id
    order by question.position;
end;
$$;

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
declare
  participant_team_id uuid;
begin
  select member.team_id
    into participant_team_id
    from public.team_members as member
    join public.profiles as profile on profile.id = member.user_id
    where member.user_id = auth.uid()
      and member.is_pinru
      and profile.role = 'peserta'
      and profile.is_active;

  if auth.uid() is null or not found then
    raise exception 'Only the active Pinru can view the team CBT attempt'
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
      and attempt.team_id = participant_team_id;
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
    or not public.has_role(array['peserta']::public.user_role[])
    or not exists (
      select 1
      from public.team_members as member
      join public.profiles as profile on profile.id = member.user_id
      where member.user_id = auth.uid()
        and member.is_pinru
        and profile.role = 'peserta'
        and profile.is_active
    ) then
    raise exception 'Only the active Pinru can view the team CBT questions'
      using errcode = '42501';
  end if;

  return query
    select attempt.id,
           question.id,
           question.position,
           question.prompt,
           question.options
    from public.cbt_attempts as attempt
    join public.team_members as member
      on member.team_id = attempt.team_id
    join public.profiles as profile
      on profile.id = member.user_id
    join public.cbt_questions as question
      on question.question_set_id = attempt.question_set_id
    where attempt.competition_id = target_competition_id
      and member.user_id = auth.uid()
      and member.is_pinru
      and profile.role = 'peserta'
      and profile.is_active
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
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null
    or not public.has_role(array['peserta']::public.user_role[]) then
    raise exception 'Only active participants can save CBT answers'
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
    join public.team_members as member
      on member.team_id = attempt.team_id
    join public.profiles as profile
      on profile.id = member.user_id
    where attempt.id = target_attempt_id
      and member.user_id = current_user_id
      and member.is_pinru
      and profile.role = 'peserta'
      and profile.is_active
    for update of attempt;

  if not found then
    raise exception 'CBT attempt not found or participant is not Pinru'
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
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null
    or not public.has_role(array['peserta']::public.user_role[]) then
    raise exception 'Only active participants can report CBT tab violations'
      using errcode = '42501';
  end if;

  select attempt.*
    into attempt_record
    from public.cbt_attempts as attempt
    join public.team_members as member
      on member.team_id = attempt.team_id
    join public.profiles as profile
      on profile.id = member.user_id
    where attempt.id = target_attempt_id
      and member.user_id = current_user_id
      and member.is_pinru
      and profile.role = 'peserta'
      and profile.is_active
    for update of attempt;

  if not found then
    raise exception 'CBT attempt not found or participant is not Pinru'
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
           jsonb_object_length(attempt.answers)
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

create or replace function public.release_cbt_attempt_lock(
  target_attempt_id uuid
)
returns boolean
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
    raise exception 'Only Panitia can authorize continuation of a CBT attempt'
      using errcode = '42501';
  end if;

  update public.cbt_attempts as attempt
  set locked_at = null
  where attempt.id = target_attempt_id
    and attempt.locked_at is not null
    and attempt.deadline_at > clock_timestamp()
    and exists (
      select 1
      from public.panitia_assignments as assignment
      where assignment.panitia_id = auth.uid()
        and assignment.competition_id = attempt.competition_id
    )
    and not exists (
      select 1
      from public.submissions as submission
      where submission.cbt_attempt_id = attempt.id
    );

  if not found then
    raise exception 'Locked attempt not found, already ended, or not assigned to this Panitia'
      using errcode = 'P0002';
  end if;

  return true;
end;
$$;

create or replace function public.finalize_cbt_attempt_internal(
  target_attempt_id uuid,
  selected_answers jsonb
)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt_competition_id text;
  attempt_team_id uuid;
  attempt_question_set_id uuid;
  total_questions integer;
  correct_answers integer := 0;
  selected_option_value jsonb;
  question_record record;
  final_score numeric;
  existing_score numeric;
begin
  select attempt.competition_id,
         attempt.team_id,
         attempt.question_set_id
    into attempt_competition_id,
         attempt_team_id,
         attempt_question_set_id
    from public.cbt_attempts as attempt
    where attempt.id = target_attempt_id
    for update;

  if not found then
    raise exception 'CBT attempt not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(selected_answers) is distinct from 'object' then
    raise exception 'CBT answers must be a JSON object'
      using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.submissions as submission
    where submission.cbt_attempt_id = target_attempt_id
  ) then
    select score.score_value
      into existing_score
      from public.scores as score
    where score.competition_id = attempt_competition_id
      and score.team_id = attempt_team_id;
    return existing_score;
  end if;

  select count(*)
    into total_questions
    from public.cbt_questions as question
    where question.question_set_id = attempt_question_set_id;

  if total_questions = 0 then
    raise exception 'A CBT score requires an available question set'
      using errcode = '55000';
  end if;
  if exists (
    select 1
    from jsonb_each(selected_answers) as answer(key, value)
    where answer.key !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) then
    raise exception 'CBT answers contain an invalid question or option'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_each(selected_answers) as answer(key, value)
    where not exists (
      select 1
      from public.cbt_questions as question
      where question.id = answer.key::uuid
        and question.question_set_id = attempt_question_set_id
    )
  ) then
    raise exception 'CBT answers contain an invalid question or option'
      using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_each(selected_answers) as answer(key, value)
    where jsonb_typeof(answer.value) is distinct from 'number'
      or answer.value #>> '{}' !~ '^[1-4]$'
  ) then
    raise exception 'CBT answers contain an invalid question or option'
      using errcode = '22023';
  end if;

  for question_record in
    select question.id, answer_key.correct_option
    from public.cbt_questions as question
    join public.cbt_answer_keys as answer_key
      on answer_key.question_id = question.id
    where question.question_set_id = attempt_question_set_id
    order by question.position
  loop
    selected_option_value := selected_answers -> question_record.id::text;
    if jsonb_typeof(selected_option_value) = 'number'
      and (selected_option_value #>> '{}') ~ '^[1-4]$'
      and (selected_option_value #>> '{}')::smallint
        = question_record.correct_option then
      correct_answers := correct_answers + 1;
    end if;
  end loop;

  final_score := round(
    correct_answers::numeric * 100 / total_questions,
    2
  );

  perform pg_catalog.set_config(
    'app.allow_cbt_submission_write',
    'on',
    true
  );

  insert into public.submissions (
    competition_id,
    team_id,
    cbt_attempt_id,
    submission_url,
    answers
  )
  values (
    attempt_competition_id,
    attempt_team_id,
    target_attempt_id,
    '',
    selected_answers
  );

  insert into public.scores (
    competition_id,
    team_id,
    juri_id,
    score_value,
    criterion_scores,
    status,
    feedback_notes
  )
  values (
    attempt_competition_id,
    attempt_team_id,
    null,
    final_score,
    '{}'::jsonb,
    'approved',
    'Nilai dihitung otomatis dari jawaban CBT.'
  );

  return final_score;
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
begin
  if auth.uid() is null
    or not public.has_role(array['peserta']::public.user_role[]) then
    raise exception 'Only active participants can submit CBT answers'
      using errcode = '42501';
  end if;

  select attempt.*
    into attempt_record
    from public.cbt_attempts as attempt
    join public.team_members as member
      on member.team_id = attempt.team_id
    join public.profiles as profile
      on profile.id = member.user_id
    where attempt.id = target_attempt_id
      and member.user_id = auth.uid()
      and member.is_pinru
      and profile.role = 'peserta'
      and profile.is_active
    for update of attempt;

  if not found then
    raise exception 'CBT attempt not found or participant is not Pinru'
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

  if total_questions = 0
    or jsonb_object_length(selected_answers) <> total_questions then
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
  current_user_id uuid := auth.uid();
  attempt_record public.cbt_attempts%rowtype;
begin
  if current_user_id is null
    or not public.has_role(array['peserta']::public.user_role[]) then
    raise exception 'Only active participants can finalize a CBT attempt'
      using errcode = '42501';
  end if;

  select attempt.*
    into attempt_record
    from public.cbt_attempts as attempt
    join public.team_members as member
      on member.team_id = attempt.team_id
    join public.profiles as profile
      on profile.id = member.user_id
    where attempt.id = target_attempt_id
      and member.user_id = current_user_id
      and member.is_pinru
      and profile.role = 'peserta'
      and profile.is_active
    for update of attempt;

  if not found then
    raise exception 'CBT attempt not found or participant is not Pinru'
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

create or replace function public.finalize_expired_cbt_attempts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  attempt_record record;
  finalized_count integer := 0;
begin
  for attempt_record in
    select attempt.id, attempt.answers
    from public.cbt_attempts as attempt
    where attempt.deadline_at <= clock_timestamp()
      and not exists (
        select 1
        from public.submissions as submission
        where submission.cbt_attempt_id = attempt.id
      )
    order by attempt.deadline_at
    for update of attempt skip locked
  loop
    perform public.finalize_cbt_attempt_internal(
      attempt_record.id,
      attempt_record.answers
    );
    finalized_count := finalized_count + 1;
  end loop;

  return finalized_count;
end;
$$;

revoke all on function public.get_cbt_attempt_state(text)
  from public, anon, authenticated;
grant execute on function public.get_cbt_attempt_state(text)
  to authenticated;

revoke all on function public.get_cbt_attempt_questions(text)
  from public, anon, authenticated;
grant execute on function public.get_cbt_attempt_questions(text)
  to authenticated;

revoke all on function public.save_cbt_answers(uuid, jsonb, integer)
  from public, anon, authenticated;
grant execute on function public.save_cbt_answers(uuid, jsonb, integer)
  to authenticated;

revoke all on function public.record_cbt_tab_violation(uuid)
  from public, anon, authenticated;
grant execute on function public.record_cbt_tab_violation(uuid)
  to authenticated;

revoke all on function public.get_cbt_proctor_attempts(text)
  from public, anon, authenticated;
grant execute on function public.get_cbt_proctor_attempts(text)
  to authenticated;

revoke all on function public.release_cbt_attempt_lock(uuid)
  from public, anon, authenticated;
grant execute on function public.release_cbt_attempt_lock(uuid)
  to authenticated;

revoke all on function public.finalize_cbt_attempt_internal(uuid, jsonb)
  from public, anon, authenticated;
revoke all on function public.finalize_expired_cbt_attempts()
  from public, anon, authenticated;
revoke all on function public.finalize_cbt_attempt_at_deadline(uuid)
  from public, anon, authenticated;
grant execute on function public.finalize_cbt_attempt_at_deadline(uuid)
  to authenticated;

select cron.schedule(
  'lt1-finalize-expired-cbt-attempts',
  '* * * * *',
  'select public.finalize_expired_cbt_attempts();'
);