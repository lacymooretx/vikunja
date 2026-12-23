# All tasks page

Added 2026-12-23 in the `aspendora` fork. Not in upstream Vikunja.

**All tasks** in the sidebar (`/tasks/all`) lists every task from every project you can see, in one table.

- **Sort** by due date, created, updated, priority, title, project, assignees, start date, or done at (when done tasks are shown). Use the "Sort by" menu or click a column header; the button beside the menu, or a second click on the header, reverses it. Tasks without a value always go last.
- **Narrow** by project (includes sub-projects), "Only tasks assigned to me", and search (title, number, project, assignee, label).
- Done tasks are hidden until "Show done tasks" is ticked.
- Everything except the search text is remembered in the browser (`localStorage.allTasksView`).

## How it works

`frontend/src/views/tasks/AllTasks.vue` loads all tasks with `allTasksQuery` (open tasks share a cache with Print and Stats) and sorts in the browser with `frontend/src/helpers/allTasks.ts`. No backend changes.

## Test and rollback

`pnpm test:unit src/helpers/allTasks.test.ts`. Rollback: revert the commit and redeploy; no data or schema changes.
