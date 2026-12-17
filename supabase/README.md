# Sate Cha accounts and reporting

Anyone can view the map. Incident reports and new community discussion messages require a signed-in account. Comments and comment flags still use the public client. Existing builds that submit reports as guests need the updated frontend.

## Setup

1. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the app environment. Keep privileged keys out of the browser.
2. Run [setup.sql](setup.sql) in the project's SQL editor. For an existing installation with reports and approximate locations, only [the account migration](migrations/20261218_report_auth.sql) is needed.
3. In Supabase Authentication, enable email/password signup and turn **Confirm email** off for this demo. Supabase then returns a session at signup. Anyone can enter an email they do not own.
4. Under Authentication → Hooks, enable **Before User Created** and select the Postgres function `public.check_sate_cha_signup`. Installing the SQL function alone does not activate it. The hook applies to new accounts throughout this project.

The CLI alternative for steps 3 and 4 is to review `supabase config diff --remote=PROJECT_REF` and then run `supabase config push --remote=PROJECT_REF` with the intended project reference. Review the preview before applying any changes.

## Privacy and limits

Signup sends a boolean `sate_cha_eligible` to Supabase Auth when the user confirms she is a woman. The hook requires that declaration. It cannot verify its truth. User metadata is editable and never serves as a report permission. Signup opens the real browser camera and captures a local frame, but the result is intentionally simulated and always passes. No gender classification or upload occurs.

Supabase checks the signed session when inserting a report. The report row omits account ID and email. A random device ID is used for corroboration and excluded from the public view. Authenticated requests may be correlated in service logs. On network failure, a report can remain in memory for the current tab with a valid session. It disappears on reload and is never automatically uploaded.

## Verification

Run [the SQL checks](tests/report_auth.sql) as the project owner to test the hook function and report permissions in a transaction that rolls back. Also test the configured Auth service directly, since SQL tests cannot confirm that a hook is enabled.

Use synthetic credentials and Demo Zone B only. Check that guests can browse and see the sign-in prompt on Report, the declaration is mandatory, signup opens the original report with no email step, and a report can be submitted. Reload to check session persistence, then sign out and check the prompt returns.

See [Supabase Auth settings](https://supabase.com/docs/guides/auth/general-configuration) and [Before User Created](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook).
