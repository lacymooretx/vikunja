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

Status: **PHASE COMPLETE — awaiting approval to proceed** (commit + deploy to tasks.aspendora.com, then Hudu how-to).
