create table public.account_device_bindings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  device_token_hash text not null unique
    check (device_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

alter table public.account_device_bindings enable row level security;

revoke all on table public.account_device_bindings from public, anon, authenticated;
grant all on table public.account_device_bindings to service_role;

create or replace function public.claim_account_device(target_device_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_role public.user_role;
  current_is_active boolean;
  registered_device_hash text;
begin
  if current_user_id is null then
    raise exception 'Login diperlukan untuk mendaftarkan perangkat.'
      using errcode = '28000';
  end if;

  if target_device_hash is null
    or target_device_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Identitas perangkat tidak valid.'
      using errcode = '22023';
  end if;

  select profile.role, profile.is_active
  into current_role, current_is_active
  from public.profiles as profile
  where profile.id = current_user_id;

  if current_role not in ('peserta', 'pendamping_regu')
    or current_is_active is distinct from true then
    raise exception 'Akun tidak memenuhi syarat pendaftaran perangkat.'
      using errcode = '42501';
  end if;

  begin
    insert into public.account_device_bindings (user_id, device_token_hash)
    values (current_user_id, target_device_hash)
    on conflict (user_id) do nothing;
  exception
    when unique_violation then
      return false;
  end;

  select binding.device_token_hash
  into registered_device_hash
  from public.account_device_bindings as binding
  where binding.user_id = current_user_id;

  return registered_device_hash = target_device_hash;
end;
$$;

create or replace function public.is_current_account_device(target_device_hash text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_role public.user_role;
  current_is_active boolean;
begin
  if current_user_id is null
    or target_device_hash is null
    or target_device_hash !~ '^[0-9a-f]{64}$' then
    return false;
  end if;

  select profile.role, profile.is_active
  into current_role, current_is_active
  from public.profiles as profile
  where profile.id = current_user_id;

  if current_role not in ('peserta', 'pendamping_regu')
    or current_is_active is distinct from true then
    return false;
  end if;

  return exists (
    select 1
    from public.account_device_bindings as binding
    where binding.user_id = current_user_id
      and binding.device_token_hash = target_device_hash
  );
end;
$$;

revoke all on function public.claim_account_device(text) from public, anon;
revoke all on function public.is_current_account_device(text) from public, anon;
grant execute on function public.claim_account_device(text) to authenticated;
grant execute on function public.is_current_account_device(text) to authenticated;