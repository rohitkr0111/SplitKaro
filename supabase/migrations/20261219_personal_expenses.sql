begin;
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
notify pgrst, 'reload schema';
commit;
