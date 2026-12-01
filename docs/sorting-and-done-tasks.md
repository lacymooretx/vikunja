# Sorting and done tasks (Table, Kanban, view default sort)

Added 2026-11-30 in the `aspendora` fork. Not in upstream Vikunja.

## What changed

| Where | Before | Now |
|---|---|---|
| Kanban | Cards always in drag order; no way to sort. | **Sort** menu in the header: Manual order, Priority (highest first), Due date (soonest first), Newest first, Recently updated, Title (A–Z). Remembered per view in the browser (`localStorage.kanbanViewSort`). |
| Kanban while sorted | n/a | Cards can still be dragged to another bucket. Reordering within a bucket is off (the sort would undo it), and no drag positions are written, so the manual order is kept for when you switch back to "Manual order". |
| Table | Completed tasks always shown. | Hidden by default. **Show done tasks** checkbox in the header, remembered per view (`localStorage.tableViewShowDone`). A filter you type that mentions `done` overrides it. |
| Table sort | Remembered per view, but the column arrows read a separate global setting and could disagree. | Arrows and rows both follow the per-view sort (URL `?sort=`, remembered in `localStorage.viewFilters`). |
| View settings | No way to set a sort; a sort stored on a view by the API was ignored. | **Default sort** picker (List, Table, Kanban). The backend now applies a view's saved sort after any sort the request asks for. List and Table start from it; Kanban uses it when its menu is on the view's choice. |

## How it works

- Backend: `TaskCollection.appendViewSort` (`pkg/models/task_collection.go`) appends `view.filter.sort_by/order_by` after the request's sort, skipping duplicates and keeping `order_by` aligned. `kanbanSortParams` (`pkg/models/kanban.go`) keeps the requested sort in each bucket and always ends with drag position as tiebreaker (before, it forced position only).
- Frontend: presets in `frontend/src/helpers/taskSortPresets.ts`. `useTaskList` takes a reactive default sort and a `hideDone` option (`withDoneHidden` adds `done = false` to the request only, not to the URL filter).

## How to test

- Go: `mage test:filter 'TestTaskCollection_appendViewSort|TestKanbanSortParams|TestTaskCollection_ReadAll_ViewSavedSort|TestTaskCollection_ReadAll_KanbanRequestedSort'`
- Frontend: `pnpm test:unit` (includes `taskSortPresets.test.ts` and the `withDoneHidden`/`hideDone` cases in `useTaskList.test.ts`).
- Manual: Kanban → Sort → Priority; cards reorder, drag to another bucket works, drag within a bucket snaps back. Table → done tasks hidden until "Show done tasks" is ticked.

## Rollback

Frontend and backend only; no migrations or data changes. Revert the commit and redeploy. Preferences stored in browsers (`kanbanViewSort`, `tableViewShowDone`) are ignored by older builds. A default sort saved on a view stays stored but is ignored again by an older backend.
