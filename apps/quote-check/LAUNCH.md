## Launch: Quote Check at quote-check.naplesaiagency.com

Quote Check tells an owner the lowest price a job can go before it loses money, and what their
planned price pays per man-hour. It has no account, no database and no secrets, so launching it
is a Railway service, a domain and two variables. The registry entry stays `building` until the
last step.

### What the engineer does (Claude does none of this)

#### 1. Supabase

Nothing. Quote Check has no migration, no table and no sign-in.

#### 2. Railway: web service

1. In the `speedy-saas` project, New Service > GitHub repo `CMPortfolio/speedy-saas`. Name it
   `quote-check`.
2. Settings: root directory = repository root; config path = `apps/quote-check/railway.json`.
   That file carries:
   - Build: `pnpm turbo build --filter=@speedy/quote-check` (after `pnpm install --frozen-lockfile`)
   - Start: `pnpm --filter @speedy/quote-check start`
   - Watch paths: `apps/quote-check/**`, `packages/**` (plus the lockfile and workspace files)
   - Health check: `/`
3. Set the variables below **before the first build** (`APP_URL` is read at build time), then
   deploy.

#### 3. Domain and Cloudflare DNS

1. In the Railway `quote-check` service > Settings > Networking > Custom Domain, add
   `quote-check.naplesaiagency.com`. Railway shows a CNAME target.
2. In Cloudflare (zone `naplesaiagency.com`) add `CNAME quote-check` pointing at that target.
   Proxy status: DNS only (grey cloud), as for the other tools.
3. Wait for Railway to show the domain as verified and the certificate as issued, then open
   `https://quote-check.naplesaiagency.com`.

### Production environment variables

| Variable    | Value                                    | Notes                                                                   |
| ----------- | ---------------------------------------- | ----------------------------------------------------------------------- |
| `NODE_ENV`  | `production`                             |                                                                         |
| `APP_URL`   | `https://quote-check.naplesaiagency.com` | no trailing slash; read at build time for metadataBase and the og:image |
| `LOG_LEVEL` | `info`                                   | optional                                                                |
| `PORT`      | set by Railway                           | do not set it yourself                                                  |

No Supabase, Resend or SMS variables. Nothing secret.

### Before you flip the registry to `live`

- [ ] Open the site on a phone, tap Check a price, enter costs, enter a job, see the result
- [ ] Copy result and paste it into a note: the numbers match the screen
- [ ] Close the tab, open the link again: it goes straight to This job (costs remembered)
- [ ] Share the link in a text message: the preview shows the Quote Check card
- [ ] Then, in a separate change, set `status: 'live'` for `quote-check` in
      `packages/registry/src/tools.ts` once you say it is shipping
