import type {TaskResponse} from '@/client/queries/tasks'

export const PRINT_DETAIL = ['compact', 'standard', 'full'] as const
export type PrintDetail = typeof PRINT_DETAIL[number]

export const PRINT_GROUP = ['none', 'project', 'due', 'priority'] as const
export type PrintGroup = typeof PRINT_GROUP[number]

export const PRINT_SORT = ['due', 'priority', 'title'] as const
export type PrintSort = typeof PRINT_SORT[number]

/** Optional fields; the title is always printed. Order here is the print order. */
export const PRINT_COLUMNS = ['identifier', 'project', 'due', 'start', 'end', 'priority', 'progress', 'assignees', 'labels'] as const
export type PrintColumn = typeof PRINT_COLUMNS[number]
export const DEFAULT_PRINT_COLUMNS: PrintColumn[] = ['identifier', 'project', 'due', 'priority', 'assignees', 'labels']

/** Reads the `cols` URL value: missing means the defaults, `none` means no optional columns. */
export function parseColumns(value: unknown): PrintColumn[] {
	if (typeof value !== 'string' || value === '') return [...DEFAULT_PRINT_COLUMNS]
	const wanted = new Set(value.split(','))
	return PRINT_COLUMNS.filter(c => wanted.has(c))
}

export function serializeColumns(columns: readonly PrintColumn[]): string {
	return columns.length ? PRINT_COLUMNS.filter(c => columns.includes(c)).join(',') : 'none'
}

export type DueBucket = 'overdue' | 'today' | 'thisWeek' | 'later' | 'none'
const DUE_BUCKET_ORDER: DueBucket[] = ['overdue', 'today', 'thisWeek', 'later', 'none']

export type TaskGroup = {
	key: string,
	tasks: TaskResponse[],
}

export function pickOption<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
	return typeof value === 'string' && (allowed as readonly string[]).includes(value)
		? value as T
		: fallback
}

/** The API sends unset dates as null or as the zero time 0001-01-01. */
export function parseDueDate(value: string | null | undefined): Date | null {
	if (!value) return null
	const date = new Date(value)
	if (Number.isNaN(date.getTime()) || date.getFullYear() < 1900) return null
	return date
}

function startOfDay(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function dueBucket(task: TaskResponse, now: Date): DueBucket {
	const due = parseDueDate(task.due_date)
	if (due === null) return 'none'
	if (due < now) return 'overdue'
	const today = startOfDay(now)
	const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
	if (due < tomorrow) return 'today'
	const weekEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7)
	if (due < weekEnd) return 'thisWeek'
	return 'later'
}

function compareDue(a: TaskResponse, b: TaskResponse): number {
	const da = parseDueDate(a.due_date)
	const db = parseDueDate(b.due_date)
	if (da === null && db === null) return 0
	// Tasks without a due date go last.
	if (da === null) return 1
	if (db === null) return -1
	return da.getTime() - db.getTime()
}

export function sortTasks(tasks: readonly TaskResponse[], sort: PrintSort): TaskResponse[] {
	const byTitle = (a: TaskResponse, b: TaskResponse) => a.title.localeCompare(b.title)
	const comparators: Record<PrintSort, (a: TaskResponse, b: TaskResponse) => number> = {
		due: (a, b) => compareDue(a, b) || b.priority - a.priority || byTitle(a, b),
		priority: (a, b) => b.priority - a.priority || compareDue(a, b) || byTitle(a, b),
		title: byTitle,
	}
	return [...tasks].sort(comparators[sort])
}

/**
 * Splits already-sorted tasks into ordered groups. Group keys are
 * `project:<id>`, `due:<bucket>` or `priority:<n>`; the caller turns them into labels.
 */
export function groupTasks(
	tasks: readonly TaskResponse[],
	group: PrintGroup,
	now: Date,
	projectTitle: (id: number) => string = id => String(id),
): TaskGroup[] {
	if (group === 'none') {
		return tasks.length ? [{key: 'all', tasks: [...tasks]}] : []
	}

	const keyOf: Record<Exclude<PrintGroup, 'none'>, (task: TaskResponse) => string> = {
		project: task => `project:${task.project_id}`,
		due: task => `due:${dueBucket(task, now)}`,
		priority: task => `priority:${task.priority}`,
	}

	const groups = new Map<string, TaskResponse[]>()
	for (const task of tasks) {
		const key = keyOf[group](task)
		const list = groups.get(key)
		if (list) list.push(task)
		else groups.set(key, [task])
	}

	const result = [...groups].map(([key, list]) => ({key, tasks: list}))
	const order: Record<Exclude<PrintGroup, 'none'>, (a: TaskGroup, b: TaskGroup) => number> = {
		project: (a, b) => projectTitle(idOf(a.key)).localeCompare(projectTitle(idOf(b.key))),
		due: (a, b) => DUE_BUCKET_ORDER.indexOf(a.key.slice(4) as DueBucket)
			- DUE_BUCKET_ORDER.indexOf(b.key.slice(4) as DueBucket),
		priority: (a, b) => idOf(b.key) - idOf(a.key),
	}
	return result.sort(order[group])
}

function idOf(key: string): number {
	return Number(key.slice(key.indexOf(':') + 1))
}

/** Turns the editor's HTML into plain text with line breaks kept, for print. */
export function descriptionToText(html: string): string {
	if (!html) return ''
	const withBreaks = html
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<\/(p|div|li|h[1-6]|blockquote|pre|tr)>/gi, '\n')
		.replace(/<li[^>]*>/gi, '• ')
	const doc = new DOMParser().parseFromString(withBreaks, 'text/html')
	return (doc.body.textContent ?? '')
		.replace(/\u00a0/g, ' ')
		.replace(/[ \t]+\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.replace(/\n+(?=• )/g, '\n')
		.trim()
}
