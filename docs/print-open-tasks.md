# Print open tasks

**Added:** 2026-11-17 (aspendora branch, frontend only, no API changes)

## What it is
A **Print** entry in the sidebar opens `/tasks/print`. It lists every open task (`done = false`) you can see, with
on-page options. Pressing **Print** (or Cmd+P) prints only the list: the sidebar, top bar and options panel are hidden on paper.

| Option | Choices | URL param |
|---|---|---|
| Tasks from | All projects, or one project (its sub-projects are included) | `project=<id>` |
| Detail | Compact checklist · Table (default) · Full detail with descriptions | `detail=compact\|standard\|full` |
| Group by | Nothing · Project (default) · Due date (Overdue / Today / Next 7 days / Later / None) · Priority | `group=none\|project\|due\|priority` |
| Sort by | Due date (default) · Priority · Title | `sort=due\|priority\|title` |
| Columns | ID, Project, Due Date, Start Date, End Date, Priority, Progress, Assignees, Labels (default: ID, Project, Due, Priority, Assignees, Labels) | `cols=identifier,due,labels` (`cols=none` = title only) |
| Only tasks assigned to me | on/off | `mine=true` |

All options are in the URL, so you can bookmark a layout you like, e.g.
`/tasks/print?detail=compact&group=due&mine=true`.

## Files
- `frontend/src/views/tasks/PrintTasks.vue`: the page and print CSS
- `frontend/src/helpers/printTasks.ts` (+ `.test.ts`): sorting, grouping, due buckets, description → plain text
- `frontend/src/router/index.ts`: route `tasks.print`
- `frontend/src/components/home/Navigation.vue`, `components/misc/Icon.ts`: sidebar link and print icon
- `frontend/src/i18n/lang/en.json`: `navigation.print`, `task.print.*`

## Testing
- `cd frontend && pnpm vitest run src/helpers/printTasks.test.ts` (13 tests)
- Manual: open `/tasks/print` and try each option, then use the browser's print preview.

## Notes / rollback
- The Table view is one `<table>` with a heading row per group, so columns line up across groups and pages. Project is left out as a column when grouping by project.
- Chrome's print preview can crop a landscape page in a short window; the saved PDF is not cropped. Checked 2026-11-17 by laying out the live page at landscape width and with Playwright `page.pdf()`.
- Fetches all open tasks once (all pages), then filters by project and assignee in the browser.
- Descriptions are printed as plain text; formatting and images are dropped.
- Rollback: revert the commit. Nothing on the server or in the database changes.
