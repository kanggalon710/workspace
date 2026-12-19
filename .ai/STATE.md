# STATE - JABNET Workspace
Updated: 2026-12-19 by claude-sonnet-5-5 (Claude Code)

## What this is
Operational platform for JABNET FTTH. Backend: Node 20, Express 5, Drizzle/MySQL.
Frontend: React 18, Vite, Tailwind, shadcn/ui. Multi-tenant staff workspace plus public
coverage page and customer portal. Architecture and MySQL patterns are in `CLAUDE.md`.

## Run and verify
```bash
npx tsc --noEmit
npx tsx --test shared/*.test.ts server/*.test.ts   # 496 tests
npm run build
npm run dev
```
Local DB: `.env` points at `jabnet_fiber_v2_dev` on 127.0.0.1:3306 but those credentials
are REJECTED by the host MariaDB (pre-existing). Working local pattern: scratch MySQL 8
container on port 3307 + env overrides (`DB_HOST=127.0.0.1 DB_PORT=3307 DB_USER=root
DB_PASSWORD=root DB_NAME=jabnet_fiber`), `npm run db:push` once, then `npm run dev`.
Deploy follows `WORKFLOW.md` (dev URL `workspace-dev.jabnet.id`). Never deploy
production without explicit user approval.

## Works
- Everything from the 2026-10-05 audit remediation (see PROGRESS) - live on workspace-dev.
- NEW (2026-10-06, local working tree on branch `main`, NOT yet committed):
  **Collection Mitra** - monthly payment tracking of partner ISPs (mitras) by JABNET root.
  Kanban at `/collections/mitra` (permission `collections_mitra`, root tenant only,
  server-enforced). Cards auto-created per active mitra per month (lazy on GET + nightly
  billing-sync hook), amount entered manually with prev-period prefill, fixed stages
  belum_bayar/dihubungi/janji_bayar/lunas/menunggak, activity log, WA CTA.
  All gates green: typecheck 0, 496/496 tests, build OK, live-verified on scratch MySQL +
  headless Chromium at 360/768/1280 (clean console, no overflow, 403 for non-root tenants).

## Security audit 2026-12 (branch `security-audit-2026-12`, local only)
Webhooks fail-closed (env: META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, TIKTOK_WEBHOOK_TOKEN,
TELEGRAM_WEBHOOK_SECRET, Chatwoot secret in /integrations), security headers, generic prod 5xx,
miniMarkdown XSS fix, secrets scrubbed from docs, legacy-data.db untracked (still in history).
Open items: `.ai/TODO.md` section "Security audit 2026-12". Collection Mitra is already committed on main.

## In progress
Nothing running. Next step: commit the Collection Mitra work (await user direction on
branch/commit) - the working tree holds it uncommitted on local `main`.

## Blocked, needs a human
- Commit/push/deploy of Collection Mitra: user decision (repo rule: no production deploy
  without explicit OK; local `main` differs from remote flow dev->main->deploy).
- Production promote reminders from 2026-10-05 entry still apply (no OTP_DEV_EXPOSE in
  prod, TRUST_PROXY default fine).

## Traps
1. `shared/routesManifest.ts` must list every SPA route in `client/App.tsx` (a drift-guard
   test fails otherwise and the server serves real 404 for unlisted paths).
2. "mitra" in schema = TENANT. The billed partner in `mitra_collections` is
   `subject_mitra_id`; the `mitra_id` column stays the owner-tenant convention (always 1).
   Never reuse the word "reseller" - `resellers = mitras` is a legacy alias.
3. Collection Mitra stages are FIXED constants in `shared/mitraCollection.ts` (no stage
   table, no Pipeline Manager) - deliberate YAGNI, see DECISIONS if that changes.
4. TEXT columns (repo convention for dates) cannot be part of a MySQL index - the
   mitra_collection_activities index is collection_id only for that reason.
5. verify-otp takes `{customerId, code}`; legacy `otpSessionId` fallback removal is due
   next release.
6. Remaining 6 npm advisories need semver-majors - deferred with owner approval (TODO).

## Recently touched
See `.ai/PROGRESS.md` 2026-10-06 entry (Collection Mitra) for the full file list.
By Claude Fable 5 (Claude Code).

## Security audit 2026-12-04 (by claude-sonnet-5-5 (Claude Code))
History scrubbed with git filter-repo and force-pushed (owner approved, this repo only); main is da473a1 with Collection Mitra and the security fixes. Server NOT updated.
Live super admin rows were reset to the owner's password (hashed, verified with Hash::check); old hashes are backed up owner-only under ~/backups/security-audit-2026-12/ on the server account.
Full findings and the credential rotation list: SECURITY-AUDIT-2026-12.md (in the Website workspace folder, outside any repo)
Open: (1) Before updating the server set META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN, TIKTOK_WEBHOOK_TOKEN (header X-Webhook-Token), TELEGRAM_WEBHOOK_SECRET (re-run setWebhook with the same secret_token) and the Chatwoot secret; until then those webhooks reject everything. (2) Owner must name the username(s) to reset: no chief0012 row exists in jabnet_workspace_main (bcrypt cost 10). (3) Ask GitHub Support to purge old commit SHAs and refs/pull/*, and rotate every secret that was in the old history. (4) Drop the legacy SHA-256 password path after migration; globalWriteGuard leaves 187 write routes unmapped.

## WhatsApp broadcast buttons (2026-12-19, local, not committed)
Native MPWA buttons (`/send-button`) are retired: WA mobile does not render them. Buttons are always text links
(`server/wa-button-text.ts`) inside `/send-media` or `/send-message`. Server ignores template `compat_mode`.
Unverified on a real phone; see TODO "WhatsApp broadcast buttons".

