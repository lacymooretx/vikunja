# Claude run log

## 2026-11-17: Print open tasks (times US Central)

- [x] **08:55 CST** Surveyed the frontend. No print view existed; the layout already hides the sidebar and navbar on print (`d-print-none`). `allTasksQuery` fetches every page of tasks.
- [x] **08:58** Added `helpers/printTasks.ts` (sort, group, due buckets, HTML → text) and `views/tasks/PrintTasks.vue`, route `/tasks/print`, sidebar link, `faPrint` icon and `en.json` strings. See `docs/print-open-tasks.md`.
- [x] **08:59** Unit tests `helpers/printTasks.test.ts`: 13/13 pass. `eslint`, `stylelint` and `vue-tsc` pass.
- [x] **09:01** Manual check: built the backend into the scratchpad, ran it on sqlite at :3456 with `pnpm dev` on :4173 and a seeded demo user and tasks. Checked the table view and the full view grouped by due date with print CSS applied. Fixes: project groups now sort by full path, table columns are fixed width, the project column shows the full path.
- [x] **09:03** Stopped the local servers and removed the placeholder `frontend/dist/index.html` I had created for `go build`.
- Already failing before this change (unrelated): `src/views/tasks/TaskDetailView.test.ts`, "reseeds the draft from the response of a save". It fails with or without these changes.
- [x] **09:12** Found I couldn't run a local copy against the live board for Lacy to try: sign-in is Entra only, and the redirect goes to tasks.aspendora.com. Lacy approved deploying.
- [x] **09:15** Committed ac0de410c. On docker-apps: tagged the old image `aspendora/vikunja:pre-print-2026-11-17` (rollback), rsynced the source, `docker build` (exit 0), `docker compose up -d`. The container is up, `/api/v1/info` reports v2.7.1-aspendora, and the live bundle contains the `tasks.print` route.
- [x] **09:20** Added a "Print open tasks" section to Hudu runbook article 681 and read it back.
- Next: Lacy picks a preferred layout, then make it the default.

## 2026-11-17: Print page columns + landscape report

- [x] **09:40** Lacy reported the landscape preview cut off on the right. Laid out the live page at landscape width (10.2in) with the print CSS applied: the table fits (979px, nothing wider except body and an extension overlay). Local Playwright `page.pdf()` in landscape fits too. Likely the preview window cropping; asked Lacy to check a saved PDF.
- [x] **09:55** Added the column picker (`cols` URL param, `parseColumns`/`serializeColumns` + 3 tests, 16/16 pass). Table view is now a single table with a heading row per group. Labels column wider; short cells don't wrap. Lint, stylelint and vue-tsc pass. Checked PDFs in table/landscape, table/portrait with custom columns, and compact.
- [x] **10:05** Commit 652a13054 deployed to docker-apps (build exit 0, container up). The live page shows one table, 20 group rows and the picker. Rollback tag `aspendora/vikunja:pre-print-2026-11-17` is still there.

## 2026-11-17: Stats page, test failures, upstream check (times US Central)

- [x] **14:55** Lacy asked for stats such as how many tasks are open. Vikunja has no stats view; the live board had 322 open tasks. Lacy approved building and deploying a Stats page.
- [x] **15:05** Added `helpers/taskStats.ts` (+7 tests) and `views/tasks/TaskStats.vue`, route `/tasks/stats`, sidebar link, `faChartColumn`, `task.stats.*` strings. Chart colours checked with the dataviz palette validator (light and dark pass). See `docs/task-stats.md`.
- [x] **15:10** Checked locally with seeded data at desktop, phone width and dark theme. Fixed narrow bar column, "0 days overdue", and overlapping week labels on phones.
- [x] **15:13** Commit 9888c3b71. Tagged rollback image `aspendora/vikunja:pre-stats-2026-11-17`, rsynced, `docker build` exit 0, `docker compose up -d`; container up, live router chunk contains `tasks/stats`.
- [x] **15:18** Test failures examined. Cause of 409 failing unit tests: this Mac runs Node 26, whose own global `localStorage` (undefined without `--localstorage-file`) hides happy-dom's. Fix: vitest `execArgv: ['--no-experimental-webstorage']`. The "already failing" TaskDetailView test had the same cause. The last failure was real: the rebrand changed `useTitle()` but not `helpers/setTitle()`, so Upcoming, Print and Stats tabs said "| Vikunja". Both now use `APP_TITLE`. All 2559 unit tests pass on Node 24 and 26. Commit 923c674d0, deployed (build exit 0, container up).
- [x] **15:20** Fixed the 4 pre-existing ESLint errors in `frontend/vite.config.ts` (commit 316013759; config-only, not redeployed). Frontend lint: 0 errors, 14 upstream `vue/require-default-prop` warnings.
- [x] **15:22** Upstream: v2.8.0 released 2026-11-05 (19 security fixes, trash bin, SSO-to-local account linking). Fork is v2.7.1 + 340 upstream commits behind; dry-run merge is clean. It adds 10 DB migrations (one-way), so the upgrade waits for Lacy's go-ahead and a DB backup.
- Next: Lacy decides on the v2.8.0 upgrade and when.
- [x] **15:25** Lacy chose to upgrade now. Merged v2.8.0 into `aspendora` (merge commit efd786de2, no conflicts). Local fixes needed to test it: pnpm's self-switch to 12.16.1 left a non-executable placeholder (ran the package's own `install.js` to link the native binary); `mage` isn't installed, so used `go run github.com/magefile/mage@v1.15.0`.
- [x] **15:28** Verified: frontend 2903/2903 unit tests, vue-tsc, lint (0 errors), stylelint, `pnpm build`; backend `go build`, `mage test:web` ok. Migrations ran on a copy of the local sqlite test DB; Stats and Print checked in the browser. Live config already uses `service.secret` and no deprecated OpenID fallback keys.
- [x] **15:28** Backup: `pg_dump -Fc vikunja_db` → docker-apps `/opt/services/vikunja/backups/vikunja_db-pre-v2.8.0-20261117-2128.dump` (UTC in name; 680 KB, 42 tables). Rollback image `aspendora/vikunja:pre-v2.8.0-2026-11-17`.
- [x] **15:34** Deployed with `RELEASE_VERSION=v2.8.0-aspendora`: build exit 0, "Ran all migrations successfully", 745 tasks before and after, `/api/v1/info` = v2.8.0-aspendora, no error log lines, MCP `list_tasks` works, live router has `/trash`, `tasks/print`, `tasks/stats`.
- Rollback (only if needed): stop vikunja, restore the dump with `pg_restore --clean -d vikunja_db`, retag `pre-v2.8.0-2026-11-17` as `:local`, `docker compose up -d`. The image alone is not enough because the migrations changed the schema.
- Not pushed to GitHub (origin); push when Lacy asks.

## 2026-11-19: Marketing tasks not visible (times US Central)

- [x] **09:42 CST** Lacy couldn't see the MKT tasks. The 25 tasks (MKT-1 … MKT-25) exist in project 23 "Marketing", owned by the `claude` user, but the project wasn't shared with team "Aspendora" (id 1), so it was hidden from Lacy. Hudu (22) and Sales (24) had the same problem; all other projects were shared (Inbox 2 is claude's own and stays unshared).
- [x] **09:43** Shared 22, 23 and 24 with team 1, admin (`PUT /projects/{id}/teams {"team_id":1,"permission":2}`); read back, all three list the team.
- Cause: the deployed vikunja-mcp has `VIKUNJA_SHARE_TEAM_IDS=1`, so `create_project` shares automatically. These projects were created on 2026-11-03 some other way, most likely the raw `vikunja_call PUT /projects`, which doesn't share.
- [x] **09:50** Lacy: "do the needful". vikunja-mcp now shares projects created via `vikunja_call PUT /projects` too (commit f1e1c5f in `~/code/vikunja-mcp`, deployed, live-tested with a throwaway project 26, since deleted). Details in that repo's runlog.

## 2026-11-22: Handoff before Mac reboot (times US Central)

- Asked by the portal session (for Lacy) to stop work before a reboot. Nothing was running from this session: no dev servers, builds, tests, Docker work or agents. Local test servers were stopped on 2026-11-17.
- Done: Print page, Stats page, test and lint fixes, v2.8.0 upgrade (all deployed); Marketing/Sales/Hudu projects shared with the team; vikunja-mcp `vikunja_call PUT /projects` auto-share (deployed 2026-11-19, live-tested).
- In progress: nothing.
- Uncommitted: nothing, in `~/code/vikunja` or `~/code/vikunja-mcp`.
- Not pushed: branch `aspendora` here and `master` in vikunja-mcp. Push only when Lacy asks.
- Open offers (not requested): make a Print layout the default once Lacy picks one; clean up the 14 upstream lint warnings.
