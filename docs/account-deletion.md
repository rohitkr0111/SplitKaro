# SplitKaro account deletion — administrator runbook

This procedure is not automated. Do not open public registration until the owner has assigned an administrator to handle requests, documented response/retention periods, and tested the process. Never run this process on real accounts for test purposes.

## Intake

The app and public web route `/delete-account` require sign-in and an explicit confirmation. On success the caller's Supabase Auth metadata contains a request timestamp and the app clears pending personal entries for that account on the current device. It does not send an email or immediately purge server records. Accounts with lost access need a monitored support address.

In the **private Supabase SQL Editor**, an authorized reviewer can check the queue without selecting emails or passwords:

```sql
select id, raw_user_meta_data ->> 'splitkaro_deletion_requested_at' as requested_at
from auth.users
where nullif(raw_user_meta_data ->> 'splitkaro_deletion_requested_at', '') is not null;
```

The timestamp is editable by the user. Never use metadata alone as deletion authority, never trust a supplied third-party account ID, and never expose this query to an app client. Verify the request and account ownership independently, using a verified channel. Do not request passwords or one-time codes. Address cancellations before processing.

## Before processing

- Identify the correct Auth user and review owned groups, shared groups, pending invitations and exported copies. Confirm any shared impact. An Auth deletion cascades to owned groups and their dependent records under the checked-in schema. Review the actual deployed constraints first.
- Resolve any required transfer of shared data before deletion. Remove identifying details in other groups, including display name, contact fields, identifying free text and unmatched invitations. Setting a member ID to null alone does not anonymize the record. Keep nonidentifying balances only where the retention policy permits it.
- Have an authorized administrator revoke sessions and remove the Auth user and related personal data following the verified request. Keep administration server-side only. Check for residual profile, personal and membership records. Verify the old login no longer works and a new account cannot claim removed memberships.
- Follow the disclosed backup and retention process. No client can retract another person's exported PDF or clear offline data on another device. Provide clear instructions to clear app storage on other devices. Confirm completion privately and minimize any administrative records retained.
- Verify from a signed-out browser and an Android test install using a disposable test identity. Test refusal, failure/retry, repeat requests, confirmation, completion and access isolation. Do not claim the process is live from a mocked test alone.
