# Owner & Auth — Open Connect

**Domain:** https://open-connect.site  
**Supabase:** huadtiuuoiriqrjpjxhr
**Intended owner email:** `tanauancharles1@gmail.com`

## Login routes (no duplicate pages)

| URL | Behavior |
|-----|----------|
| `/login` | Redirects to `/auth` (canonical) |
| `/auth` | Sign in / sign up / reset |

Email + password works when Supabase Auth email provider is enabled.

## GitHub sign-in (required for “Continue with GitHub”)

UI already calls `supabase.auth.signInWithOAuth({ provider: "github" })`.

**Until configured, GitHub button fails** — enable in Supabase:

1. [GitHub Developer Settings](https://github.com/settings/developers) → New OAuth App  
   - Homepage: `https://open-connect.site`  
   - Callback: `https://huadtiuuoiriqrjpjxhr.supabase.co/auth/v1/callback`
2. Supabase Dashboard → Authentication → Providers → **GitHub** → enable  
   - Client ID + Client Secret from the OAuth App
3. Authentication → URL configuration  
   - Site URL: `https://open-connect.site`  
   - Redirect allow list: `https://open-connect.site/**`, `https://open-connect.site/auth`, localhost if needed

Same pattern for Google if desired.

## Connecting Google and GitHub to an existing account

Settings → **Security & login** → **Connected accounts** links an extra sign-in
provider to the account you are already signed in to, so it uses the same profile,
roles, and data. Nothing is merged into a second account.

- Providers: Google and GitHub (the same two enabled for sign-in).
- Supabase Auth → Providers must have **Enable Manual Linking** on
  (`security_manual_linking_enabled`); the client calls `auth.linkIdentity()`.
- Disconnect calls `auth.unlinkIdentity()`. The last remaining identity cannot be
  disconnected, so a user can never lock themselves out.
- A failed link returns to `/settings#security` with the provider error, shown as a
  toast (for example "already connected to a different account").
- The redirect target must stay on the allow list: `https://open-connect.site/settings`.

## Sign in with Auth0 using an existing account

1. Create a production Auth0 Regular Web Application restricted to the intended database or enterprise connection. Copy the exact callback URL shown by Supabase when adding the custom provider into Auth0's Allowed Callback URLs and confirm that the intended account has a verified email. Keep the client secret in provider configuration.
2. In Supabase Authentication → Providers, create the OIDC provider `custom:auth0` from the production Auth0 issuer and application credentials. Keep the app redirect allowlist scoped to the production `/auth` and `/settings` URLs. Enable Manual Linking for the authenticated settings flow.
3. Set the public Cloudflare Pages build flag `VITE_AUTH0_SIGN_IN_ENABLED=true` and rebuild. Sign in to the existing Open Connect account and choose **Settings → Security & login → Connected accounts → Auth0 → Connect**. Complete Auth0 sign-in and confirm that the Auth0 identity is linked.
4. In a separate private window, choose **Continue with Auth0** at `/auth?returnTo=%2Fdashboard`. Confirm the same Supabase user ID, dashboard, owner permissions, and existing organization data. Only consider disabling the previous sign-in method after this verification and a tested rollback.

The OIDC connection changes the sign-in provider while Supabase continues to issue the application session and enforce the existing ownership policies. Use separate provider applications and credentials for preview deployments.

## Make tanauancharles1@gmail.com platform Owner

After the user exists in `auth.users` (sign up once with email or GitHub):

```sql
-- Platform role (legacy user_roles used by useRoles / admin UI)
insert into public.user_roles (user_id, role)
select id, 'owner'::public.app_role
from auth.users
where email = 'tanauancharles1@gmail.com'
on conflict do nothing;

-- Ensure owner role present even if row exists as user
update public.user_roles ur
set role = 'owner'
from auth.users u
where ur.user_id = u.id and u.email = 'tanauancharles1@gmail.com';

-- Org membership: set HillStreet (or primary org) member role to owner
update public.organization_members om
set role = 'owner'
from auth.users u
where om.user_id = u.id and u.email = 'tanauancharles1@gmail.com';
```

If no org membership exists, create org + membership in the UI after login, then re-run the org update.

**Service role** may be required for `auth.users` reads in SQL editor.

## Free OpenRouter models (gateway)

| Client model id | Resolves to |
|-----------------|-------------|
| `open-connect/free` / `free` / `open-connect/auto-free` | `openrouter/free` (OpenRouter free auto-router) |
| `open-connect/free-rotate` / `free-rotate` | Round-robin across `:free` pool |
| Any `*:free` id | Passed through |

Free-tier limits (OpenRouter): ~20 RPM; 50 or 1000 RPD depending on ≥$10 lifetime credits.

## Common login bugs

| Symptom | Cause | Fix |
|---------|--------|-----|
| GitHub button error | Provider disabled | Enable GitHub OAuth in Supabase |
| Redirect loop | Wrong Site URL | Set Site URL to open-connect.site |
| Session but no owner UI | Missing `user_roles.owner` | Run SQL above |
| Duplicate /login vs /auth | Intentional redirect | Use `/auth` only in links |
| Connect Google/GitHub missing | Manual linking disabled | Supabase → Auth → Providers → Enable Manual Linking |
| Link fails "already connected" | Identity belongs to another account | Sign in with that provider instead |
