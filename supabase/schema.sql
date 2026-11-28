-- Run this once in the Supabase SQL editor before deploying the app.
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  emoji text not null default '💸',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null,
  phone text not null check (phone ~ '^[+][1-9][0-9]{7,14}$'),
  color text not null,
  user_id uuid references auth.users(id) on delete set null,
  unique (group_id, phone)
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null, amount numeric(12,2) not null check (amount > 0),
  paid_by uuid not null references public.group_members(id),
  split_among uuid[] not null check (cardinality(split_among) > 0),
  date timestamptz not null, category text not null, note text
);
create table public.advances (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  paid_by uuid not null references public.group_members(id),
  amount numeric(12,2) not null check (amount > 0), note text not null, date timestamptz not null
);
create table public.settlements (
  group_id uuid not null references public.groups(id) on delete cascade,
  key text not null, primary key (group_id, key)
);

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
  where user_id is null and phone = coalesce(auth.jwt() ->> 'phone', '');
$$;
grant execute on function public.accept_group_invitations() to authenticated;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.advances enable row level security;
alter table public.settlements enable row level security;
create policy "members can read groups" on public.groups for select using (created_by = auth.uid() or public.is_group_member(id));
create policy "users can create groups" on public.groups for insert with check (created_by = auth.uid());
create policy "owners can update groups" on public.groups for update using (public.is_group_owner(id));
create policy "owners can delete groups" on public.groups for delete using (public.is_group_owner(id));
create policy "members can read group people" on public.group_members for select using (public.is_group_member(group_id) or user_id = auth.uid());
create policy "owners can add people" on public.group_members for insert with check (public.is_group_owner(group_id));
create policy "owners can remove people" on public.group_members for delete using (public.is_group_owner(group_id));
create policy "members can manage expenses" on public.expenses for all using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));
create policy "members can manage advances" on public.advances for all using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));
create policy "members can manage settlements" on public.settlements for all using (public.is_group_member(group_id)) with check (public.is_group_member(group_id));

-- Enable this publication once; it powers live updates on every device.
alter publication supabase_realtime add table public.groups, public.group_members, public.expenses, public.advances, public.settlements;
