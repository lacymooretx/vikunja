# Upstream upgrade to v2.8.0

**Done:** 2026-11-17 15:34 CST. Fork branch `aspendora`, merge commit efd786de2.

## What changed
Upstream v2.8.0 (2026-11-05): 19 security fixes, a trash bin with undo for tasks and projects (new **Trash** sidebar
entry), and linking an SSO account to a local one. 10 new DB migrations (one-way). Frontend now pins pnpm 12.16.1.
Config deprecations: `service.jwtsecret` (use `service.secret`; ours already does), OpenID `emailfallback` /
`usernamefallback` (not used by us), `legal.imprinturl` / `privacyurl` (not used).

## How it was done
1. `git fetch --tags upstream && git merge --no-ff v2.8.0` (no conflicts with the fork's branding, identifier search,
   Print and Stats commits).
2. Tests: `pnpm test:unit --run`, `vue-tsc`, `pnpm lint`, `pnpm lint:styles`, `pnpm build`; backend `go build ./...`
   and `go run github.com/magefile/mage@v1.15.0 test:web`.
3. On docker-apps: `docker exec postgres pg_dump -U vikunja_user -Fc vikunja_db > backups/...dump`, tag the running
   image, rsync the source, `docker build --build-arg RELEASE_VERSION=v2.8.0-aspendora -t aspendora/vikunja:local src/`,
   `docker compose up -d`, check the log for "Ran all migrations successfully".

## Rollback
Restore the DB dump (`backups/vikunja_db-pre-v2.8.0-20261117-2128.dump`, `pg_restore --clean`), retag
`aspendora/vikunja:pre-v2.8.0-2026-11-17` as `:local`, `docker compose up -d`. The old image alone won't work against
the migrated schema.

## Gotchas for next time
- pnpm 12 is a native binary. If `pnpm` fails with `ENOEXEC` after a version switch, run
  `node ~/Library/pnpm/.tools/pnpm/<ver>/node_modules/pnpm/install.js` once.
- `mage` isn't installed on Lacy's Mac; `go run github.com/magefile/mage@v1.15.0 <target>` works.
- Frontend unit tests on Node 25+ need `--no-experimental-webstorage` (already in `vite.config.ts`).
