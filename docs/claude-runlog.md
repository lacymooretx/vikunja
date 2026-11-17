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
