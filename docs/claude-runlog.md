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
