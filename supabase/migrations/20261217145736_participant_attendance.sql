create table public.attendance_qr_codes (
  id uuid primary key default gen_random_uuid(),
  action text not null
    check (action in ('arrival', 'leave', 'return', 'departure')),
  token uuid not null unique default gen_random_uuid(),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint attendance_qr_codes_action_key unique (action)
);

create table public.participant_attendance_state (
  participant_id uuid primary key
    references public.profiles(id) on delete cascade,
  status text not null default 'not_arrived'
    check (status in ('not_arrived', 'present', 'away', 'departed')),
  next_sequence_number bigint not null default 1
    check (next_sequence_number > 0),
  updated_at timestamptz not null default now()
);

create table public.participant_attendance_events (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null
    references public.profiles(id) on delete cascade,
  sequence_number bigint not null check (sequence_number > 0),
  action text not null
    check (action in ('arrival', 'leave', 'return', 'departure')),
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.profiles(id) on delete set null,
  check (voided_by is null or voided_at is not null),
  unique (participant_id, sequence_number)
);

create index participant_attendance_events_participant_idx
  on public.participant_attendance_events (participant_id, sequence_number desc);

create unique index participant_attendance_one_active_arrival_idx
  on public.participant_attendance_events (participant_id)
  where action = 'arrival' and voided_at is null;

create unique index participant_attendance_one_active_departure_idx
  on public.participant_attendance_events (participant_id)
  where action = 'departure' and voided_at is null;

alter table public.attendance_qr_codes enable row level security;
alter table public.participant_attendance_state enable row level security;
alter table public.participant_attendance_events enable row level security;

revoke all on public.attendance_qr_codes,
  public.participant_attendance_state,
  public.participant_attendance_events from public, anon, authenticated;
grant select on public.attendance_qr_codes,
  public.participant_attendance_state,
  public.participant_attendance_events to authenticated;

create policy "Panitia read team roster for attendance"
  on public.team_members for select to authenticated
  using (public.has_role(array['panitia']::public.user_role[]));

create policy "Panitia read teams for attendance"
  on public.teams for select to authenticated
  using (
    public.has_role(array['panitia']::public.user_role[])
    and exists (
      select 1
      from public.team_members as member
      where member.team_id = teams.id
    )
  );

create policy "Panitia read profiles for attendance"
  on public.profiles for select to authenticated
  using (
    public.has_role(array['panitia']::public.user_role[])
    and (
      exists (
        select 1
        from public.team_members as member
        where member.user_id = profiles.id
      )
      or profiles.role = 'panitia'
    )
  );

create policy "Panitia read all attendance QR codes"
  on public.attendance_qr_codes for select to authenticated
  using (public.has_role(array['panitia']::public.user_role[]));

create policy "Participants, panitia, and operators read attendance state"
  on public.participant_attendance_state for select to authenticated
  using (
    (
      participant_id = (select auth.uid())
      and public.has_role(array['peserta']::public.user_role[])
    )
    or public.has_role(array['panitia', 'operator']::public.user_role[])
  );

create policy "Participants, panitia, and operators read attendance history"
  on public.participant_attendance_events for select to authenticated
  using (
    (
      participant_id = (select auth.uid())
      and public.has_role(array['peserta']::public.user_role[])
    )
    or public.has_role(array['panitia', 'operator']::public.user_role[])
  );

create or replace function public.ensure_attendance_qr_codes()
returns table (action text, token uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text;
begin
  if (select auth.uid()) is null
    or not public.has_role(array['panitia']::public.user_role[])
  then
    raise exception 'Hanya panitia yang dapat menampilkan QR kehadiran'
      using errcode = '42501';
  end if;

  foreach action_name in array array[
    'arrival',
    'leave',
    'return',
    'departure'
  ]
  loop
    insert into public.attendance_qr_codes (action, created_by)
    values (action_name, (select auth.uid()))
    on conflict on constraint attendance_qr_codes_action_key do nothing;
  end loop;

  return query
  select qr.action, qr.token
  from public.attendance_qr_codes as qr
  order by array_position(
    array['arrival', 'leave', 'return', 'departure']::text[],
    qr.action
  );
end;
$$;

create or replace function public.get_attendance_qr_details(
  target_token uuid
)
returns table (action text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
    or not public.has_role(array['peserta']::public.user_role[])
  then
    raise exception 'Masuk menggunakan akun peserta untuk memindai QR'
      using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.attendance_qr_codes as qr
    where qr.token = target_token
  ) then
    raise exception 'QR kehadiran tidak ditemukan'
      using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.team_members as member
    join public.profiles as profile
      on profile.id = member.user_id
    where member.user_id = (select auth.uid())
      and profile.role = 'peserta'
      and profile.is_active
  ) then
    raise exception 'Akun Anda bukan anggota regu yang aktif'
      using errcode = '42501';
  end if;

  return query
  select qr.action
  from public.attendance_qr_codes as qr
  where qr.token = target_token;
end;
$$;

create or replace function public.record_attendance_scan(
  target_token uuid
)
returns table (
  recorded_event_id uuid,
  action text,
  status text,
  recorded_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  qr_code public.attendance_qr_codes%rowtype;
  attendance_state public.participant_attendance_state%rowtype;
  next_status text;
  new_event_id uuid;
  new_event_at timestamptz;
  current_participant_id uuid := (select auth.uid());
begin
  if current_participant_id is null
    or not public.has_role(array['peserta']::public.user_role[])
  then
    raise exception 'Masuk menggunakan akun peserta untuk mencatat kehadiran'
      using errcode = '42501';
  end if;

  select qr.*
    into qr_code
  from public.attendance_qr_codes as qr
  where qr.token = target_token;

  if not found then
    raise exception 'QR kehadiran tidak ditemukan'
      using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.team_members as member
    join public.profiles as profile
      on profile.id = member.user_id
    where member.user_id = current_participant_id
      and profile.role = 'peserta'
      and profile.is_active
  ) then
    raise exception 'Akun Anda bukan anggota regu yang aktif'
      using errcode = '42501';
  end if;

  insert into public.participant_attendance_state (participant_id)
  values (current_participant_id)
  on conflict (participant_id) do nothing;

  select state.*
    into attendance_state
  from public.participant_attendance_state as state
  where state.participant_id = current_participant_id
  for update;

  if qr_code.action = 'arrival'
    and attendance_state.status = 'not_arrived'
  then
    next_status := 'present';
  elsif qr_code.action = 'leave'
    and attendance_state.status = 'present'
  then
    next_status := 'away';
  elsif qr_code.action = 'return'
    and attendance_state.status = 'away'
  then
    next_status := 'present';
  elsif qr_code.action = 'departure'
    and attendance_state.status = 'present'
  then
    next_status := 'departed';
  else
    raise exception 'Aksi % tidak sesuai dengan status kehadiran saat ini (%)',
      case qr_code.action
        when 'arrival' then 'Kedatangan'
        when 'leave' then 'Izin meninggalkan lokasi kemah'
        when 'return' then 'Kembali ke lokasi kemah'
        when 'departure' then 'Kepulangan'
      end,
      case attendance_state.status
        when 'not_arrived' then 'Belum datang ke lokasi kemah'
        when 'present' then 'Berada di lokasi kemah'
        when 'away' then 'Sedang izin meninggalkan lokasi kemah'
        when 'departed' then 'Sudah pulang dari lokasi kemah'
      end
      using errcode = '23514';
  end if;

  insert into public.participant_attendance_events (
    participant_id,
    sequence_number,
    action,
    recorded_by
  )
  values (
    current_participant_id,
    attendance_state.next_sequence_number,
    qr_code.action,
    current_participant_id
  )
  returning id, created_at into new_event_id, new_event_at;

  update public.participant_attendance_state as state
  set status = next_status,
      next_sequence_number = attendance_state.next_sequence_number + 1,
      updated_at = now()
  where state.participant_id = current_participant_id;

  return query
  select new_event_id, qr_code.action, next_status, new_event_at;
end;
$$;

create or replace function public.cancel_attendance_event(
  target_event_id uuid
)
returns table (
  participant_id uuid,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_event public.participant_attendance_events%rowtype;
  state_row public.participant_attendance_state%rowtype;
  event_row record;
  recalculated_status text := 'not_arrived';
begin
  if (select auth.uid()) is null
    or not public.has_role(array['panitia']::public.user_role[])
  then
    raise exception 'Hanya panitia yang dapat membatalkan catatan kehadiran'
      using errcode = '42501';
  end if;

  select event.*
    into target_event
  from public.participant_attendance_events as event
  where event.id = target_event_id;

  if not found then
    raise exception 'Catatan kehadiran tidak ditemukan'
      using errcode = 'P0002';
  end if;

  select state.*
    into state_row
  from public.participant_attendance_state as state
  where state.participant_id = target_event.participant_id
  for update;

  if not found then
    raise exception 'Status kehadiran tidak ditemukan'
      using errcode = 'P0002';
  end if;

  select event.*
    into target_event
  from public.participant_attendance_events as event
  where event.id = target_event_id
  for update;

  if target_event.voided_at is not null then
    raise exception 'Catatan ini sudah dibatalkan'
      using errcode = '23514';
  end if;

  update public.participant_attendance_events as event
  set voided_at = now(),
      voided_by = (select auth.uid())
  where event.id = target_event_id;

  for event_row in
    select event.action
    from public.participant_attendance_events as event
    where event.participant_id = target_event.participant_id
      and event.voided_at is null
    order by event.sequence_number
  loop
    if event_row.action = 'arrival'
      and recalculated_status = 'not_arrived'
    then
      recalculated_status := 'present';
    elsif event_row.action = 'leave'
      and recalculated_status = 'present'
    then
      recalculated_status := 'away';
    elsif event_row.action = 'return'
      and recalculated_status = 'away'
    then
      recalculated_status := 'present';
    elsif event_row.action = 'departure'
      and recalculated_status = 'present'
    then
      recalculated_status := 'departed';
    else
      raise exception 'Catatan ini masih diperlukan oleh riwayat setelahnya. Batalkan catatan setelahnya terlebih dahulu.'
        using errcode = '23514';
    end if;
  end loop;

  update public.participant_attendance_state as state
  set status = recalculated_status,
      updated_at = now()
  where state.participant_id = target_event.participant_id;

  return query
  select target_event.participant_id, recalculated_status;
end;
$$;

revoke all on function public.ensure_attendance_qr_codes()
  from public, anon, authenticated;
revoke all on function public.get_attendance_qr_details(uuid)
  from public, anon, authenticated;
revoke all on function public.record_attendance_scan(uuid)
  from public, anon, authenticated;
revoke all on function public.cancel_attendance_event(uuid)
  from public, anon, authenticated;

grant execute on function public.ensure_attendance_qr_codes()
  to authenticated;
grant execute on function public.get_attendance_qr_details(uuid)
  to authenticated;
grant execute on function public.record_attendance_scan(uuid)
  to authenticated;
grant execute on function public.cancel_attendance_event(uuid)
  to authenticated;

do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'participant_attendance_events'
  ) then
    alter publication supabase_realtime
      add table public.participant_attendance_events;
  end if;
end;
$$;
