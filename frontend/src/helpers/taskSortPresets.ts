import type {TaskFilterParams} from '@/client/queries/tasks'

// Fixed sort choices shared by the Kanban sort menu and the view settings.
// Each preset ends with a tiebreaker so equal values keep a stable order.
export type TaskSortPresetKey =
	| 'priority'
	| 'dueDate'
	| 'created'
	| 'updated'
	| 'title'

export interface TaskSortPreset {
	key: TaskSortPresetKey
	sort_by: string[]
	order_by: ('asc' | 'desc')[]
}

export const TASK_SORT_PRESETS: readonly TaskSortPreset[] = [
	{key: 'priority', sort_by: ['priority', 'due_date'], order_by: ['desc', 'asc']},
	{key: 'dueDate', sort_by: ['due_date', 'priority'], order_by: ['asc', 'desc']},
	{key: 'created', sort_by: ['created'], order_by: ['desc']},
	{key: 'updated', sort_by: ['updated'], order_by: ['desc']},
	{key: 'title', sort_by: ['title'], order_by: ['asc']},
]

export function isTaskSortPresetKey(value: unknown): value is TaskSortPresetKey {
	return TASK_SORT_PRESETS.some(preset => preset.key === value)
}

export function getTaskSortPreset(key: TaskSortPresetKey): TaskSortPreset {
	const preset = TASK_SORT_PRESETS.find(p => p.key === key)
	if (!preset) {
		throw new Error(`Unknown sort preset ${key}`)
	}
	return preset
}

/** Finds the preset a stored sort matches, or null when it is empty or custom. */
export function findTaskSortPreset(sortBy?: string[] | null, orderBy?: string[] | null): TaskSortPresetKey | null {
	if (!sortBy || sortBy.length === 0) {
		return null
	}
	const match = TASK_SORT_PRESETS.find(preset =>
		preset.sort_by.length === sortBy.length &&
		preset.sort_by.every((field, i) => field === sortBy[i]) &&
		preset.order_by.every((order, i) => order === (orderBy?.[i] ?? 'asc')),
	)
	return match?.key ?? null
}

/** The sort_by/order_by pair for a preset, or empty arrays for manual order. */
export function taskSortParams(key: TaskSortPresetKey | null): Pick<TaskFilterParams, 'sort_by' | 'order_by'> {
	if (key === null) {
		return {sort_by: [], order_by: []}
	}
	const preset = getTaskSortPreset(key)
	return {sort_by: [...preset.sort_by], order_by: [...preset.order_by]}
}

/**
 * Turns a stored sort_by/order_by pair into the `{field: order}` shape the list
 * and table views use, or null when nothing is stored.
 */
export function sortByFromParams(sortBy?: string[] | null, orderBy?: string[] | null): Record<string, 'asc' | 'desc'> | null {
	if (!sortBy || sortBy.length === 0) {
		return null
	}
	const result: Record<string, 'asc' | 'desc'> = {}
	sortBy.forEach((field, i) => {
		result[field] = orderBy?.[i] === 'desc' ? 'desc' : 'asc'
	})
	return result
}
