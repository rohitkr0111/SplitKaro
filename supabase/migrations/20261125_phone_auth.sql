-- Run this migration ONLY if you already ran schema.sql before switching to phone sign-in.
-- Existing email-only group members cannot be matched to a phone identity automatically.
-- This migration is suitable when no shared groups have been created yet.

alter table public.group_members add column if not exists phone text;
alter table public.group_members drop constraint if exists group_members_group_id_email_key;
alter table public.group_members drop column if exists email;
alter table public.group_members alter column phone set not null;
alter table public.group_members add constraint group_members_phone_e164 check (phone ~ '^[+][1-9][0-9]{7,14}$');
alter table public.group_members add constraint group_members_group_id_phone_key unique (group_id, phone);

create or replace function public.accept_group_invitations() returns void
language sql security definer set search_path = public as $$
  update public.group_members set user_id = auth.uid()
  where user_id is null and phone = coalesce(auth.jwt() ->> 'phone', '');
$$;
