alter table public.event_settings
  add column certificate_next_serial integer
  check (certificate_next_serial between 1 and 100000);

create table public.certificate_issues (
  id uuid primary key default gen_random_uuid(),
  serial_number integer not null
    check (serial_number between 1 and 99999),
  recipient_user_id uuid references public.profiles(id) on delete set null,
  recipient_role text not null
    check (recipient_role in ('peserta', 'pendamping_regu')),
  recipient_name text not null,
  team_id uuid references public.teams(id) on delete set null,
  team_name text not null,
  team_category public.team_category not null,
  score_snapshot jsonb not null
    check (jsonb_typeof(score_snapshot) = 'array'),
  template_version text not null default 'lt-2026-v2',
  status text not null default 'issued'
    check (status in ('issued', 'replaced')),
  issued_by uuid references public.profiles(id) on delete set null,
  issued_at timestamptz not null default now(),
  replaced_by uuid references public.certificate_issues(id) on delete set null,
  unique (serial_number)
);

create unique index certificate_issues_active_recipient_idx
  on public.certificate_issues (recipient_user_id)
  where recipient_user_id is not null and status = 'issued';

create index certificate_issues_team_issued_at_idx
  on public.certificate_issues (team_id, issued_at desc);

alter table public.certificate_issues enable row level security;
revoke all on public.certificate_issues from anon, authenticated;
grant select on public.certificate_issues to authenticated;

create policy "Operators and recipients read certificate issues"
  on public.certificate_issues for select to authenticated
  using (
    public.has_role(array['operator']::public.user_role[])
    or (
      recipient_user_id = (select auth.uid())
      and status = 'issued'
    )
  );

create or replace function public.certificate_score_snapshot(target_team_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'title', case competition.title
          when 'PBB Variasi' then 'Kreasi PBB'
          when 'Menaksir' then 'Menaksir Luas'
          when 'SSC' then 'Smart Scout Competition'
          when 'SMS' then 'Sandi Morse dan Semaphore'
          else competition.title
        end,
        'averageScore', score.average_score,
        'roundedScore', round(score.average_score)::integer,
        'rating', case
          when round(score.average_score) <= 65 then 'Cukup'
          when round(score.average_score) <= 80 then 'Baik'
          else 'Sangat Baik'
        end
      )
      order by array_position(
        array[
          'Tapak Tenda',
          'PBB Variasi',
          'Semaphore Dance',
          'Senam Pramuka Jilid 2',
          'Pionering',
          'Menaksir',
          'Mini Pionering',
          'SSC',
          'SMS',
          'Sandi LEMDIKARNU'
        ]::text[],
        competition.title
      )
    ),
    '[]'::jsonb
  )
  from public.competitions as competition
  join (
    select
      score.competition_id,
      avg(score.score_value) as average_score
    from public.scores as score
    where score.team_id = target_team_id
      and score.status = 'approved'
    group by score.competition_id
  ) as score on score.competition_id = competition.id
  where competition.title = any (
    array[
      'Tapak Tenda',
      'PBB Variasi',
      'Semaphore Dance',
      'Senam Pramuka Jilid 2',
      'Pionering',
      'Menaksir',
      'Mini Pionering',
      'SSC',
      'SMS',
      'Sandi LEMDIKARNU'
    ]::text[]
  );
$$;

revoke all on function public.certificate_score_snapshot(uuid)
  from public, anon, authenticated;

create or replace function public.issue_certificates(starting_serial integer default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_titles constant text[] := array[
    'Tapak Tenda',
    'PBB Variasi',
    'Semaphore Dance',
    'Senam Pramuka Jilid 2',
    'Pionering',
    'Menaksir',
    'Mini Pionering',
    'SSC',
    'SMS',
    'Sandi LEMDIKARNU'
  ];
  next_serial integer;
  first_serial integer;
  pending_count integer;
  issued_count integer;
begin
  if (select auth.uid()) is null
    or not public.has_role(array['operator']::public.user_role[]) then
    raise exception 'Only operators can issue certificates'
      using errcode = '42501';
  end if;

  select settings.certificate_next_serial
  into next_serial
  from public.event_settings as settings
  where settings.id
  for update;

  if not found then
    raise exception 'Event settings are not initialized' using errcode = 'P0002';
  end if;

  if (select count(*) from public.competitions) <> cardinality(expected_titles)
    or (
      select count(distinct competition.title)
      from public.competitions as competition
    ) <> cardinality(expected_titles)
    or exists (
      select expected.title
      from unnest(expected_titles) as expected(title)
      except
      select competition.title
      from public.competitions as competition
    ) then
    raise exception 'Certificate issuance requires exact competition title matches'
      using errcode = '23514';
  end if;

  if not exists (select 1 from public.teams)
    or not exists (select 1 from public.competitions) then
    raise exception 'Teams and competitions must be configured before issuance'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from public.teams as team
    cross join public.competitions as competition
    left join public.scores as score
      on score.team_id = team.id
      and score.competition_id = competition.id
    group by team.id, competition.id
    having count(score.id) = 0
      or bool_or(score.status <> 'approved')
      or exists (
        select 1
        from public.judge_assignments as assignment
        left join public.scores as assigned_score
          on assigned_score.team_id = team.id
          and assigned_score.competition_id = competition.id
          and assigned_score.juri_id = assignment.juri_id
        where assignment.competition_id = competition.id
          and (
            assigned_score.id is null
            or assigned_score.status <> 'approved'
          )
      )
  ) then
    raise exception 'All team scores must be approved before certificates are issued'
      using errcode = '23514';
  end if;

  with recipients as (
    select
      profile.id as recipient_user_id,
      profile.role::text as recipient_role,
      profile.full_name as recipient_name,
      team.id as team_id,
      team.name as team_name,
      team.category as team_category
    from public.team_members as membership
    join public.profiles as profile on profile.id = membership.user_id
    join public.teams as team on team.id = membership.team_id
    where profile.role = 'peserta'

    union all

    select
      profile.id,
      profile.role::text,
      profile.full_name,
      team.id,
      team.name,
      team.category
    from public.teams as team
    join public.profiles as profile on profile.id = team.pendamping_id
    where profile.role = 'pendamping_regu'
  )
  select count(*)
  into pending_count
  from recipients
  where not exists (
    select 1
    from public.certificate_issues as existing
    where existing.recipient_user_id = recipients.recipient_user_id
      and existing.status = 'issued'
  );

  if pending_count = 0 then
    return 0;
  end if;

  if next_serial is null then
    if starting_serial is null
      or starting_serial < 1
      or starting_serial > 99999 then
      raise exception 'Enter a starting certificate serial from 1 to 99999'
        using errcode = '22023';
    end if;
    first_serial := starting_serial;
  else
    if starting_serial is not null and starting_serial <> next_serial then
      raise exception 'The next certificate serial is already reserved'
        using errcode = '23514';
    end if;
    first_serial := next_serial;
  end if;

  if first_serial + pending_count - 1 > 99999 then
    raise exception 'The certificate serial range exceeds five digits'
      using errcode = '22023';
  end if;

  with recipients as (
    select
      profile.id as recipient_user_id,
      profile.role::text as recipient_role,
      profile.full_name as recipient_name,
      team.id as team_id,
      team.name as team_name,
      team.category as team_category
    from public.team_members as membership
    join public.profiles as profile on profile.id = membership.user_id
    join public.teams as team on team.id = membership.team_id
    where profile.role = 'peserta'

    union all

    select
      profile.id,
      profile.role::text,
      profile.full_name,
      team.id,
      team.name,
      team.category
    from public.teams as team
    join public.profiles as profile on profile.id = team.pendamping_id
    where profile.role = 'pendamping_regu'
  ),
  pending_recipients as (
    select recipients.*
    from recipients
    where not exists (
      select 1
      from public.certificate_issues as existing
      where existing.recipient_user_id = recipients.recipient_user_id
        and existing.status = 'issued'
    )
  ),
  numbered_recipients as (
    select
      pending_recipients.*,
      row_number() over (
        order by
          pending_recipients.team_name,
          pending_recipients.recipient_name,
          pending_recipients.recipient_user_id
      ) as serial_offset
    from pending_recipients
  )
  insert into public.certificate_issues (
    serial_number,
    recipient_user_id,
    recipient_role,
    recipient_name,
    team_id,
    team_name,
    team_category,
    score_snapshot,
    issued_by
  )
  select
    first_serial + numbered.serial_offset - 1,
    numbered.recipient_user_id,
    numbered.recipient_role,
    numbered.recipient_name,
    numbered.team_id,
    numbered.team_name,
    numbered.team_category,
    public.certificate_score_snapshot(numbered.team_id),
    (select auth.uid())
  from numbered_recipients as numbered;

  get diagnostics issued_count = row_count;

  update public.event_settings
  set certificate_next_serial = first_serial + issued_count
  where id;

  return issued_count;
end;
$$;

revoke all on function public.issue_certificates(integer) from public, anon;
grant execute on function public.issue_certificates(integer) to authenticated;

create or replace function public.reissue_certificate(target_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  expected_titles constant text[] := array[
    'Tapak Tenda',
    'PBB Variasi',
    'Semaphore Dance',
    'Senam Pramuka Jilid 2',
    'Pionering',
    'Menaksir',
    'Mini Pionering',
    'SSC',
    'SMS',
    'Sandi LEMDIKARNU'
  ];
  next_serial integer;
  current_issue_id uuid;
  new_issue_id uuid;
  recipient_role text;
  recipient_name text;
  current_team_id uuid;
  current_team_name text;
  current_team_category public.team_category;
begin
  if (select auth.uid()) is null
    or not public.has_role(array['operator']::public.user_role[]) then
    raise exception 'Only operators can reissue certificates'
      using errcode = '42501';
  end if;

  select settings.certificate_next_serial
  into next_serial
  from public.event_settings as settings
  where settings.id
  for update;

  if not found then
    raise exception 'Event settings are not initialized' using errcode = 'P0002';
  end if;

  if next_serial is null or next_serial > 99999 then
    raise exception 'Certificate serials have not been initialized or are exhausted'
      using errcode = '22023';
  end if;

  if (select count(*) from public.competitions) <> cardinality(expected_titles)
    or (
      select count(distinct competition.title)
      from public.competitions as competition
    ) <> cardinality(expected_titles)
    or exists (
      select expected.title
      from unnest(expected_titles) as expected(title)
      except
      select competition.title
      from public.competitions as competition
    ) then
    raise exception 'Certificate issuance requires exact competition title matches'
      using errcode = '23514';
  end if;

  select
    profile.role::text,
    profile.full_name,
    team.id,
    team.name,
    team.category
  into
    recipient_role,
    recipient_name,
    current_team_id,
    current_team_name,
    current_team_category
  from public.profiles as profile
  join public.team_members as membership on membership.user_id = profile.id
  join public.teams as team on team.id = membership.team_id
  where profile.id = target_user_id
    and profile.role = 'peserta'

  union all

  select
    profile.role::text,
    profile.full_name,
    team.id,
    team.name,
    team.category
  from public.profiles as profile
  join public.teams as team on team.pendamping_id = profile.id
  where profile.id = target_user_id
    and profile.role = 'pendamping_regu'
  limit 1;

  if not found then
    raise exception 'Recipient must be assigned to a team before reissue'
      using errcode = '23514';
  end if;

  select existing.id
  into current_issue_id
  from public.certificate_issues as existing
  where existing.recipient_user_id = target_user_id
    and existing.status = 'issued'
  for update;

  if not found then
    raise exception 'No active certificate exists for this recipient'
      using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.competitions as competition
    left join public.scores as score
      on score.competition_id = competition.id
      and score.team_id = current_team_id
    where competition.title = any(expected_titles)
    group by competition.id
    having count(score.id) = 0
      or bool_or(score.status <> 'approved')
      or exists (
        select 1
        from public.judge_assignments as assignment
        left join public.scores as assigned_score
          on assigned_score.team_id = current_team_id
          and assigned_score.competition_id = competition.id
          and assigned_score.juri_id = assignment.juri_id
        where assignment.competition_id = competition.id
          and (
            assigned_score.id is null
            or assigned_score.status <> 'approved'
          )
      )
  ) then
    raise exception 'All team scores must be approved before certificates are reissued'
      using errcode = '23514';
  end if;

  update public.certificate_issues
  set status = 'replaced'
  where id = current_issue_id;

  insert into public.certificate_issues (
    serial_number,
    recipient_user_id,
    recipient_role,
    recipient_name,
    team_id,
    team_name,
    team_category,
    score_snapshot,
    issued_by
  )
  values (
    next_serial,
    target_user_id,
    recipient_role,
    recipient_name,
    current_team_id,
    current_team_name,
    current_team_category,
    public.certificate_score_snapshot(current_team_id),
    (select auth.uid())
  )
  returning id into new_issue_id;

  update public.certificate_issues
  set replaced_by = new_issue_id
  where id = current_issue_id;

  update public.event_settings
  set certificate_next_serial = next_serial + 1
  where id;

  return next_serial;
end;
$$;

revoke all on function public.reissue_certificate(uuid) from public, anon;
grant execute on function public.reissue_certificate(uuid) to authenticated;