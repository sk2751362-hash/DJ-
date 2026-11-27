# Supabase authentication setup

The existing site is a static HTML, CSS and JavaScript site. Authentication uses Supabase Auth and Postgres row-level security; never add a service-role key to the website. The static page shell is public by nature: only database-backed data and operations are private, enforced by RLS and the Edge Function. Do not put confidential records in static HTML.

## 1. Create and configure the Supabase project

1. Create a Supabase project and keep its database password and service-role key private.
2. In **Authentication → URL Configuration**, set the production **Site URL** and add exact redirect URLs for the deployed site, including `/login.html` and `/reset-password.html`. Add local development URLs only while testing.
3. In **Authentication → Providers → Email**, require email confirmation and configure a trusted SMTP provider for verification, invitation and recovery email. Keep Supabase rate limits enabled.
4. Set the minimum password length to at least 8 characters in the project's password policy. The sign-up and reset forms also enforce 8 characters; Supabase Auth remains authoritative.
5. In the SQL editor, run [`supabase/migrations/202611270001_auth.sql`](./supabase/migrations/202611270001_auth.sql).
6. After registering and verifying your own first account, promote it once in the SQL editor:

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'your-verified-admin-email@example.com');
   ```

   Run this only in the trusted SQL editor, for the exact verified account you control. Anyone with a valid email can self-register without an ID or admin approval; mandatory email verification must be enabled in Supabase. Self-service sign-up always creates a Student; never expose role changes through user-editable profile fields. The profile table has no password column.

## 2. Configure the public browser client

Set `supabaseUrl` and `supabaseAnonKey` in [`auth-config.js`](./auth-config.js) to the project's **Project URL** and **publishable/anon key**. These are public client values. Do not use a secret key or service-role key. Database RLS policies are the security boundary, not hiding the anon key.

The browser SDK is pinned to Supabase JS `2.119.2` and uses PKCE authorization, refresh-token rotation and the provider's managed browser session storage. Supabase Auth handles password hashing and verification; the website never stores passwords. Keep the Supabase project's allowed origins, redirect URLs, password policy and session lifetime appropriately restricted.

The site currently has no project URL or public key configured in [`auth-config.js`](./auth-config.js); add the Supabase **Project URL** and **publishable/anon key** there when ready. The existing warning is intentional. Signup, login, email, password recovery, profiles and role checks are not live until real credentials, the database migration and the Supabase project settings have been configured.

Serve the site over HTTP(S), not `file://`. For example, from the project directory run `python -m http.server 8000`, then open `http://localhost:8000`. Configure that exact origin as a redirect URL during development.

## 3. Deploy the protected user-invitation function

The service-role key is used only inside the Supabase Edge Function to invite users and list Auth accounts. From a trusted terminal with the Supabase CLI linked to this project, set Edge Function secrets (never commit them):

```text
supabase secrets set SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
supabase secrets set SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_PRIVATE_SERVICE_ROLE_KEY
supabase secrets set APP_ALLOWED_ORIGINS=https://your-production-domain.example,http://localhost:8000
supabase functions deploy admin-users
```

Use the correct deployed origin(s), without a trailing slash. The function checks the caller's verified Supabase session and database role before using its server-only service key. It supports administrator-only user listing and email invitations; role changes use the database's permission-checked RPC. New invitations are always Students until an administrator changes their role.

## 4. Optional Turnstile bot protection

Supabase Auth supports Cloudflare Turnstile and hCaptcha. This website has a configurable **Turnstile** widget (not Google reCAPTCHA). CAPTCHA is not active by default.

1. Create a Turnstile widget in Cloudflare and allow the exact website hostnames you use, including a real staging hostname for testing.
2. In the Supabase dashboard, go to **Authentication → Bot and Abuse Protection**, enable CAPTCHA protection, choose **Turnstile**, and enter the Turnstile **secret key** in Supabase. Supabase Auth validates the tokens sent by the browser. Do not copy the secret into any website file.
3. Add only the Turnstile **site key** (public) to `auth-config.js`:

   ```js
   export const captchaProvider = "turnstile";
   export const captchaSiteKey = "YOUR_PUBLIC_TURNSTILE_SITE_KEY";
   ```

4. Configure the site's HTTPS origin and email redirects in Supabase, then test sign-up, sign-in, email resend, and password recovery with a real Turnstile challenge. Verify that missing, invalid, expired, and replayed CAPTCHA tokens are rejected by Supabase. If the site applies a Content Security Policy, allow only the required Supabase and `challenges.cloudflare.com` endpoints.

Until both the browser widget and the matching Supabase-side secret/verification are configured and tested, CAPTCHA is **not enabled and must not be relied on**. The client only sends the short-lived challenge token; Supabase performs verification. Never store the secret in `auth-config.js`, `auth.js`, or other frontend files.

## 5. Test with real project accounts

1. Serve over HTTP(S), confirm that a short password and a mismatched confirmation are rejected, then sign up with an email account you control and verify the email.
2. Sign in, update the profile, sign out, then verify private profile access redirects when signed out.
3. Request a password reset; use the emailed link to set a new password and verify the new credentials.
4. Promote the trusted test account to Admin using the SQL bootstrap above; verify the admin dashboard and user list.
5. Invite a second account, confirm the email, and test role changes. Confirm users cannot edit their own role or read another user's profile.
6. As Admin, create, edit and delete departments and announcements; verify public pages show public data, drafts remain private, and non-admin accounts cannot write.
7. Test a non-admin call to the Edge Function and confirm it is rejected. Test email rate limits, invalid input, and layouts at mobile and desktop widths.

Email delivery, session policies, allowed redirect URLs and live access-control tests require the actual Supabase project and cannot be verified against placeholder client configuration.

