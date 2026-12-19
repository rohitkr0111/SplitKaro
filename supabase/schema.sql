-- ==============================================================================
-- SplitKaro Database Schema & Setup
-- Run this complete script in the Supabase Dashboard -> SQL Editor -> New Query.
-- ==============================================================================

-- 1. Create Tables
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  emoji text not null default '💸',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null,
  phone text not null, -- Stores Email or Phone identifier
  color text not null,
  user_id uuid references auth.users(id) on delete set null,
  unique (group_id, phone)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null,
  amount numeric(12,2) not null check (amount > 0),
  paid_by uuid not null references public.group_members(id),
  split_among uuid[] not null check (cardinality(split_among) > 0),
  date timestamptz not null,
  category text not null,
  note text
);

create table if not exists public.advances (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  paid_by uuid not null references public.group_members(id),
  amount numeric(12,2) not null check (amount > 0),
  note text not null,
  date timestamptz not null
);

create table if not exists public.settlements (
  group_id uuid not null references public.groups(id) on delete cascade,
  key text not null,
  primary key (group_id, key)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  identifier text not null,
  identifier_type text not null default 'email',
  created_at timestamptz not null default now()
);

-- Independent of group membership. Safe to apply to an existing SplitKaro project.
create table if not exists public.personal_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  amount numeric(12,2) not null check (amount > 0 and amount <> 'NaN'::numeric),
  date date not null,
  category text not null check (category in ('food','transport','accommodation','activities','shopping','utilities','other')),
  note text check (char_length(note) <= 500)
);

create index if not exists personal_expenses_user_date_idx
  on public.personal_expenses (user_id, date desc, id);

alter table public.personal_expenses enable row level security;
revoke all on public.personal_expenses from public, anon, authenticated;
grant select, insert, update, delete on public.personal_expenses to authenticated;
drop policy if exists "manage own personal expenses" on public.personal_expenses;
create policy "manage own personal expenses" on public.personal_expenses
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 2. Security & Helper Functions
create or replace function public.is_group_member(target_group_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = target_group_id and user_id = auth.uid());
$$;

create or replace function public.is_group_owner(target_group_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.groups where id = target_group_id and created_by = auth.uid());
$$;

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

-- 3. Row Level Security (RLS)
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.advances enable row level security;
alter table public.settlements enable row level security;
alter table public.profiles enable row level security;

-- Drop existing policies if they already exist to avoid errors on re-run
drop policy if exists "members can read groups" on public.groups;
drop policy if exists "users can create groups" on public.groups;
drop policy if exists "owners can update groups" on public.groups;
drop policy if exists "owners can delete groups" on public.groups;
create policy "members can read groups" on public.groups for select using (created_by = auth.uid() or public.is_group_member(id));
create policy "users can create groups" on public.groups for insert with check (created_by = auth.uid());
create policy "owners can update groups" on public.groups for update using (public.is_group_owner(id));
create policy "owners can delete groups" on public.groups for delete using (public.is_group_owner(id));

drop policy if exists "members can read group people" on public.group_members;
drop policy if exists "owners can add people" on public.group_members;
drop policy if exists "owners can remove people" on public.group_members;
create policy "members can read group people" on public.group_members for select using (public.is_group_member(group_id) or user_id = auth.uid());
create policy "owners can add people" on public.group_members for insert with check (public.is_group_owner(group_id));
create policy "owners can remove people" on public.group_members for delete using (public.is_group_owner(group_id));

drop policy if exists "members can manage expenses" on public.expenses;
create policy "members can manage expenses" on public.expenses for all using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));

drop policy if exists "members can manage advances" on public.advances;
create policy "members can manage advances" on public.advances for all using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));

drop policy if exists "members can manage settlements" on public.settlements;
create policy "members can manage settlements" on public.settlements for all using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));

drop policy if exists "users can read profiles" on public.profiles;
drop policy if exists "users can update own profile" on public.profiles;
create policy "users can read profiles" on public.profiles for select using (true);
create policy "users can update own profile" on public.profiles for all using (auth.uid() = id);

-- 4. Enable Realtime Publications safely
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'groups') then
    alter publication supabase_realtime add table public.groups, public.group_members, public.expenses, public.advances, public.settlements;
  end if;
end;
$$;

-- 5. Force PostgREST to reload schema cache immediately
notify pgrst, 'reload schema';
