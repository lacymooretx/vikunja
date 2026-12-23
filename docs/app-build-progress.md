# App build progress

## Phase 1: Sorting and done-task UX (Table + Kanban), started 2026-11-30

Goal: sort Kanban cards (e.g. by priority), stop completed tasks cluttering the Table, make sorts stick, and let a view carry a default sort.

Deliverables:
1. Backend applies a view's saved sort; Kanban buckets honor a requested sort (drag position as tiebreaker).
2. View settings: "Default sort" picker.
3. Table: completed tasks hidden by default, per-view "Show done tasks" toggle; sort remembered per view with correct header arrows.
4. Kanban: sort dropdown (manual, priority, due date, created, updated, title), remembered per view.

Verification: Go tests (`mage test:filter`), frontend unit tests, vue-tsc, ESLint, stylelint, local browser check.

Risks/assumptions:
- Sort presets are fixed choices, not a free-form multi-field builder.
- While a Kanban sort is active, reordering inside a bucket is disabled (the sort would undo it); moving between buckets still works.
- Hiding done tasks in the Table is a per-browser preference; a typed filter that mentions `done` overrides it.

Verification (2026-11-30, CST):
- Go: 4 new tests pass (`pkg/models/task_collection_view_sort_test.go`); golangci-lint v2.14.0 on `pkg/models`: 0 issues.
- Frontend: 2918/2918 unit tests; vue-tsc clean; ESLint 0 errors (14 old upstream warnings); stylelint clean.
- Browser: Table, Kanban and view settings checked on a local copy with seeded tasks (details in the runlog, 21:25).

Docs: `docs/sorting-and-done-tasks.md`.

Status: **Approved and deployed 2026-11-30 ~23:00 CST.** Commit 656719d26 (pushed to Gitea 23:12). Rollback image `aspendora/vikunja:pre-sorting-2026-11-30`. Verified live (bundle contains the new code; Kanban API sorts by priority). Hudu runbook article 681 updated.

## Phase 2: All tasks page, 2026-12-23

Goal: one list of every task across projects, sortable by due date, created and other fields. Deliverable: `/tasks/all` (see `docs/all-tasks.md`). Verified with unit tests, type check, lint and a local browser check.

Status: **deployed 2026-12-23 13:54 CST** (commit 1419e47c3) together with the login form fix (9faa46f33).
