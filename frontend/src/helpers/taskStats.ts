import type {TaskResponse} from '@/client/queries/tasks'
import {parseDueDate} from '@/helpers/printTasks'

const DAY = 24 * 60 * 60 * 1000

/** How many weeks of history the stats page loads and charts. */
export const STATS_WEEKS = 12

export const AGE_BUCKETS = ['week', 'month', 'quarter', 'older'] as const
export type AgeBucket = typeof AGE_BUCKETS[number]

export type TaskSummary = {
	open: number,
	overdue: number,
	dueToday: number,
	dueWeek: number,
	noDueDate: number,
	unassigned: number,
	highPriority: number,
	stale: number,
	createdLast7: number,
	createdPrev7: number,
	doneLast7: number,
	donePrev7: number,
	medianOpenAgeDays: number | null,
	medianDaysToFinish: number | null,
}

export type WeekStat = {
	start: Date,
	created: number,
	done: number,
}

export type CountRow = {
	key: string,
	open: number,
	overdue: number,
}

function startOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Monday 00:00 of the week `date` is in. */
export function startOfWeek(date: Date): Date {
	const day = startOfDay(date)
	const offset = (day.getDay() + 6) % 7
	return new Date(day.getFullYear(), day.getMonth(), day.getDate() - offset)
}

function addDays(date: Date, days: number): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function median(values: number[]): number | null {
	if (values.length === 0) return null
	const sorted = [...values].sort((a, b) => a - b)
	const mid = Math.floor(sorted.length / 2)
	return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function isOverdue(task: TaskResponse, now: Date): boolean {
	const due = parseDueDate(task.due_date)
	return due !== null && due < now
}

function between(value: string | null | undefined, from: Date, to: Date): boolean {
	const date = parseDueDate(value)
	return date !== null && date >= from && date < to
}

/**
 * Headline numbers. `open` are the open tasks in scope; `done` are tasks
 * finished during the loaded history window.
 */
export function summarize(open: readonly TaskResponse[], done: readonly TaskResponse[], now: Date): TaskSummary {
	const today = startOfDay(now)
	const tomorrow = addDays(today, 1)
	const weekEnd = addDays(today, 7)
	const last7 = new Date(now.getTime() - 7 * DAY)
	const prev7 = new Date(now.getTime() - 14 * DAY)
	const staleBefore = new Date(now.getTime() - 30 * DAY)
	const all = [...open, ...done]

	const ages = open
		.map(t => parseDueDate(t.created))
		.filter((d): d is Date => d !== null)
		.map(d => (now.getTime() - d.getTime()) / DAY)
	const finishTimes = done
		.map(t => [parseDueDate(t.created), parseDueDate(t.done_at)] as const)
		.filter((pair): pair is readonly [Date, Date] => pair[0] !== null && pair[1] !== null)
		.map(([c, d]) => Math.max(0, (d.getTime() - c.getTime()) / DAY))

	return {
		open: open.length,
		overdue: open.filter(t => isOverdue(t, now)).length,
		dueToday: open.filter(t => between(t.due_date, now, tomorrow)).length,
		dueWeek: open.filter(t => between(t.due_date, now, weekEnd)).length,
		noDueDate: open.filter(t => parseDueDate(t.due_date) === null).length,
		unassigned: open.filter(t => t.assignees.length === 0).length,
		highPriority: open.filter(t => t.priority >= 3).length,
		stale: open.filter(t => {
			const updated = parseDueDate(t.updated)
			return updated !== null && updated < staleBefore
		}).length,
		createdLast7: all.filter(t => between(t.created, last7, now)).length,
		createdPrev7: all.filter(t => between(t.created, prev7, last7)).length,
		doneLast7: done.filter(t => between(t.done_at, last7, now)).length,
		donePrev7: done.filter(t => between(t.done_at, prev7, last7)).length,
		medianOpenAgeDays: median(ages),
		medianDaysToFinish: median(finishTimes),
	}
}

/** Created and finished counts per week (Monday start), oldest first; the last week is the current one. */
export function weeklyFlow(open: readonly TaskResponse[], done: readonly TaskResponse[], now: Date, weeks = STATS_WEEKS): WeekStat[] {
	const thisWeek = startOfWeek(now)
	const result: WeekStat[] = []
	for (let i = weeks - 1; i >= 0; i--) {
		const start = addDays(thisWeek, -7 * i)
		const end = addDays(start, 7)
		result.push({
			start,
			created: [...open, ...done].filter(t => between(t.created, start, end)).length,
			done: done.filter(t => between(t.done_at, start, end)).length,
		})
	}
	return result
}

export function ageBucket(task: TaskResponse, now: Date): AgeBucket {
	const created = parseDueDate(task.created)
	const days = created ? (now.getTime() - created.getTime()) / DAY : Infinity
	if (days < 7) return 'week'
	if (days < 30) return 'month'
	if (days < 90) return 'quarter'
	return 'older'
}

/**
 * Counts open (and overdue) tasks per key. A task with several keys (labels,
 * assignees) counts once under each; one with none counts under `emptyKey`.
 * Rows are sorted by open count, largest first.
 */
export function countBy(
	tasks: readonly TaskResponse[],
	keysOf: (task: TaskResponse) => readonly string[],
	now: Date,
	emptyKey = '',
): CountRow[] {
	const rows = new Map<string, CountRow>()
	for (const task of tasks) {
		const keys = keysOf(task)
		const overdue = isOverdue(task, now)
		for (const key of keys.length ? keys : [emptyKey]) {
			const row = rows.get(key) ?? {key, open: 0, overdue: 0}
			row.open++
			if (overdue) row.overdue++
			rows.set(key, row)
		}
	}
	return [...rows.values()].sort((a, b) => b.open - a.open || a.key.localeCompare(b.key))
}

/** Keeps the first `limit` rows and folds the rest into one row under `otherKey`. */
export function topRows(rows: readonly CountRow[], limit: number, otherKey: string): CountRow[] {
	if (rows.length <= limit) return [...rows]
	const rest = rows.slice(limit)
	return [
		...rows.slice(0, limit),
		{
			key: otherKey,
			open: rest.reduce((n, r) => n + r.open, 0),
			overdue: rest.reduce((n, r) => n + r.overdue, 0),
		},
	]
}
