import type {TaskResponse} from '@/client/queries/tasks'
import {parseDueDate} from '@/helpers/printTasks'

export type AllTasksOrder = 'asc' | 'desc'

/** Sortable fields, with the direction that is most useful when a field is first picked. */
export const ALL_TASKS_SORTS = {
	due_date: 'asc',
	created: 'desc',
	updated: 'desc',
	priority: 'desc',
	title: 'asc',
	project: 'asc',
	assignee: 'asc',
	start_date: 'asc',
	done_at: 'desc',
} as const satisfies Record<string, AllTasksOrder>

export type AllTasksSort = keyof typeof ALL_TASKS_SORTS

export function isAllTasksSort(value: unknown): value is AllTasksSort {
	return typeof value === 'string' && Object.hasOwn(ALL_TASKS_SORTS, value)
}

export interface SortNames {
	project: (task: TaskResponse) => string
	assignee: (task: TaskResponse) => string
}

function sortValue(task: TaskResponse, field: AllTasksSort, names: SortNames): string | number | null {
	switch (field) {
		case 'title': return task.title
		case 'project': return names.project(task) || null
		case 'assignee': return names.assignee(task) || null
		case 'priority': return task.priority || null
		default: return parseDueDate(task[field])?.getTime() ?? null
	}
}

/** Sorts a copy. Tasks without a value go last in both directions; ties are newest first. */
export function sortAllTasks(
	tasks: readonly TaskResponse[],
	field: AllTasksSort,
	order: AllTasksOrder,
	names: SortNames,
): TaskResponse[] {
	const direction = order === 'asc' ? 1 : -1
	return tasks
		.map(task => ({task, value: sortValue(task, field, names)}))
		.sort((a, b) => {
			if (a.value === null || b.value === null) {
				return Number(a.value === null) - Number(b.value === null) || b.task.id - a.task.id
			}
			const compared = typeof a.value === 'string'
				? a.value.localeCompare(String(b.value), undefined, {numeric: true})
				: a.value - Number(b.value)
			return compared * direction || b.task.id - a.task.id
		})
		.map(({task}) => task)
}

/** Every word must appear in the title, identifier, project, assignees or labels. */
export function matchesSearch(task: TaskResponse, search: string, names: SortNames): boolean {
	const words = search.toLowerCase().split(/\s+/).filter(Boolean)
	if (words.length === 0) return true
	const text = [
		task.title,
		task.identifier,
		names.project(task),
		names.assignee(task),
		...task.labels.map(label => label.title ?? ''),
	].join(' ').toLowerCase()
	return words.every(word => text.includes(word))
}
