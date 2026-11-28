-- Migration: Support Email or Phone for Group Members & Authentication
-- Run this in the Supabase SQL Editor if you have an existing database.

-- 1. Relax phone check constraint so group_members can store either Email or Phone
alter table public.group_members drop constraint if exists group_members_phone_check;
alter table public.group_members drop constraint if exists group_members_phone_e164;
alter table public.group_members alter column phone type text;
alter table public.group_members add constraint group_members_identifier_check 
  check (char_length(trim(phone)) >= 3);

-- 2. Optional: Create profiles table for user identity
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  identifier text not null,
  identifier_type text not null default 'email',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "Users can read profiles" on public.profiles;
create policy "Users can read profiles" on public.profiles for select using (true);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for all using (auth.uid() = id);

-- 3. Update accept_group_invitations to match by email, phone, or custom identifier
create or replace function public.accept_group_invitations() returns void
language sql security definer set search_path = public as $$
  update public.group_members set user_id = auth.uid()
  where user_id is null and (
    lower(phone) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'identifier', ''))
    or lower(phone) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or (
      length(regexp_replace(phone, '\D', '', 'g')) >= 7
      and regexp_replace(phone, '\D', '', 'g') = regexp_replace(coalesce(auth.jwt() -> 'user_metadata' ->> 'phone', auth.jwt() -> 'user_metadata' ->> 'identifier', ''), '\D', '', 'g')
    )
    or phone = coalesce(auth.jwt() ->> 'phone', '')
  );
$$;

grant execute on function public.accept_group_invitations() to authenticated;
