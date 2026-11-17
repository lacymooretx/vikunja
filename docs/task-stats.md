# Task stats page

**Added:** 2026-11-17 (aspendora branch, frontend only, no API changes)

## What it is
A **Stats** entry in the sidebar opens `/tasks/stats`. It can be limited to one project (its sub-projects are
included, `project=<id>`) or to tasks assigned to you (`mine=true`); both are in the URL so a view can be bookmarked.

- **Headline numbers:** open, overdue, due today, due in the next 7 days, no due date, not assigned, high priority
  or above, not updated in 30+ days, created and finished in the last 7 days (with the 7 days before for comparison),
  typical (median) age of open tasks, typical time from creation to done over the last 12 weeks.
- **Created vs finished:** one pair of bars per week for the last 12 weeks (weeks start Monday), hover for exact
  numbers, "Show as a table" for the numbers plus net change.
- **Open tasks by** project, assignee, priority, label and age, each with an overdue count. The 12 largest rows are
  shown and the rest are folded into "Everything else".
- **Lists:** the 10 most overdue tasks, the 10 oldest open tasks, and the 10 that have gone longest without an update.

## How it gets the data
Two client-side queries through `allTasksQuery`: `done = false` (shared with the Print page) and
`done = true && done_at > now-91d`. Every task created in the 12-week window is in one of those two sets.

## Files
- `frontend/src/views/tasks/TaskStats.vue`: the page
- `frontend/src/helpers/taskStats.ts` (+ `.test.ts`): summary numbers, weekly flow, age buckets, counting
- `frontend/src/router/index.ts` (`tasks.stats`), `components/home/Navigation.vue`, `components/misc/Icon.ts` (`faChartColumn`)
- `frontend/src/i18n/lang/en.json`: `navigation.stats`, `task.stats.*`

## Testing
- `cd frontend && pnpm vitest run src/helpers/taskStats.test.ts` (7 tests)
- Manual: open `/tasks/stats`, switch project and "only mine", check light and dark theme and a phone-width window.

## Notes / rollback
- Chart colours are categorical slots 1 and 2 of the validated palette (blue created, orange finished), stepped
  separately for dark mode; legend plus a table view so colour is never the only cue.
- Rollback: revert commit 9888c3b71, or on docker-apps retag `aspendora/vikunja:pre-stats-2026-11-17` as `:local`
  and `docker compose up -d`.
