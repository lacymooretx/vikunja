import {describe, expect, it} from 'vitest'
import type {TaskResponse} from '@/client/queries/tasks'
import {isAllTasksSort, matchesSearch, sortAllTasks, type SortNames} from './allTasks'

function task(id: number, fields: Partial<TaskResponse> = {}): TaskResponse {
	return {
		id,
		title: `Task ${id}`,
		identifier: `T-${id}`,
		priority: 0,
		project_id: 1,
		labels: [],
		assignees: [],
		...fields,
	} as TaskResponse
}

const names: SortNames = {
	project: t => ['', 'Zebra', 'Apple'][t.project_id] ?? '',
	assignee: t => t.assignees.map(a => a.username).join(', '),
}
const ids = (tasks: TaskResponse[]) => tasks.map(t => t.id)

describe('sortAllTasks', () => {
	const dated = [
		task(1, {due_date: '0001-01-01T00:00:00Z'}),
		task(2, {due_date: '2026-12-30T00:00:00Z'}),
		task(3, {due_date: '2026-12-01T00:00:00Z'}),
		task(4),
	]

	it('keeps tasks without a due date last in both directions', () => {
		expect(ids(sortAllTasks(dated, 'due_date', 'asc', names))).toEqual([3, 2, 4, 1])
		expect(ids(sortAllTasks(dated, 'due_date', 'desc', names))).toEqual([2, 3, 4, 1])
	})

	it('sorts by created date', () => {
		const tasks = [task(1, {created: '2026-12-02T00:00:00Z'}), task(2, {created: '2026-11-02T00:00:00Z'})]
		expect(ids(sortAllTasks(tasks, 'created', 'desc', names))).toEqual([1, 2])
		expect(ids(sortAllTasks(tasks, 'created', 'asc', names))).toEqual([2, 1])
	})

	it('sorts by priority with unset last and ties newest first', () => {
		const tasks = [task(1), task(2, {priority: 3}), task(3, {priority: 5}), task(4, {priority: 3})]
		expect(ids(sortAllTasks(tasks, 'priority', 'desc', names))).toEqual([3, 4, 2, 1])
	})

	it('sorts by project name and numbers inside titles', () => {
		expect(ids(sortAllTasks([task(1), task(2, {project_id: 2})], 'project', 'asc', names))).toEqual([2, 1])
		expect(ids(sortAllTasks([task(10), task(9)], 'title', 'asc', names))).toEqual([9, 10])
	})
})

describe('matchesSearch', () => {
	it('needs every word, in any searchable field', () => {
		const t = task(1, {title: 'Fix printer', labels: [{title: 'Urgent'}] as TaskResponse['labels']})
		expect(matchesSearch(t, 'PRINTER zebra urgent', names)).toBe(true)
		expect(matchesSearch(t, 'printer apple', names)).toBe(false)
		expect(matchesSearch(t, '  ', names)).toBe(true)
	})
})

describe('isAllTasksSort', () => {
	it('rejects unknown and inherited keys', () => {
		expect(isAllTasksSort('created')).toBe(true)
		expect(isAllTasksSort('toString')).toBe(false)
		expect(isAllTasksSort(undefined)).toBe(false)
	})
})
