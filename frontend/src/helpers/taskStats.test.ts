import {describe, expect, it} from 'vitest'
import type {TaskResponse} from '@/client/queries/tasks'
import {ageBucket, countBy, median, startOfWeek, summarize, topRows, weeklyFlow} from './taskStats'

const now = new Date(2026, 10, 17, 9, 0) // Tue 17 Nov 2026, 09:00 local
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString()
const daysAhead = (n: number) => daysAgo(-n)

function task(id: number, fields: Partial<TaskResponse> = {}): TaskResponse {
	return {
		id,
		title: `Task ${id}`,
		done: false,
		priority: 0,
		project_id: 1,
		due_date: '0001-01-01T00:00:00Z',
		created: daysAgo(1),
		updated: daysAgo(1),
		labels: [],
		assignees: [],
		...fields,
	} as TaskResponse
}

describe('median', () => {
	it('handles odd, even and empty lists', () => {
		expect(median([3, 1, 2])).toBe(2)
		expect(median([4, 1, 2, 3])).toBe(2.5)
		expect(median([])).toBeNull()
	})
})

describe('startOfWeek', () => {
	it('returns the Monday of the week', () => {
		expect(startOfWeek(now)).toEqual(new Date(2026, 10, 16))
		expect(startOfWeek(new Date(2026, 10, 22, 23))).toEqual(new Date(2026, 10, 16))
	})
})

describe('summarize', () => {
	it('counts the headline numbers', () => {
		const open = [
			task(1, {due_date: daysAgo(2), priority: 4, assignees: [{id: 1}] as TaskResponse['assignees']}),
			task(2, {due_date: daysAhead(0.2), created: daysAgo(10)}),
			task(3, {due_date: daysAhead(3), updated: daysAgo(40), created: daysAgo(40)}),
			task(4),
		]
		const done = [
			task(5, {done: true, created: daysAgo(4), done_at: daysAgo(2)}),
			task(6, {done: true, created: daysAgo(20), done_at: daysAgo(10)}),
		]
		const s = summarize(open, done, now)
		expect(s).toMatchObject({
			open: 4,
			overdue: 1,
			dueToday: 1,
			dueWeek: 2,
			noDueDate: 1,
			unassigned: 3,
			highPriority: 1,
			stale: 1,
			createdLast7: 3, // tasks 1, 4 and 5
			createdPrev7: 1, // task 2
			doneLast7: 1,
			donePrev7: 1,
		})
		expect(s.medianOpenAgeDays).toBeCloseTo(5.5)
		expect(s.medianDaysToFinish).toBeCloseTo(6)
	})
})

describe('weeklyFlow', () => {
	it('buckets created and finished tasks by week', () => {
		const weeks = weeklyFlow(
			[task(1, {created: daysAgo(0.5)}), task(2, {created: daysAgo(8)})],
			[task(3, {done: true, created: daysAgo(9), done_at: daysAgo(0.5)})],
			now,
			3,
		)
		expect(weeks.map(w => [w.start.getDate(), w.created, w.done])).toEqual([
			[2, 1, 0], // task 3 was created on Sun 8 Nov
			[9, 1, 0],
			[16, 1, 1],
		])
	})
})

describe('ageBucket', () => {
	it('sorts by how long ago the task was created', () => {
		expect(ageBucket(task(1, {created: daysAgo(2)}), now)).toBe('week')
		expect(ageBucket(task(1, {created: daysAgo(20)}), now)).toBe('month')
		expect(ageBucket(task(1, {created: daysAgo(60)}), now)).toBe('quarter')
		expect(ageBucket(task(1, {created: daysAgo(200)}), now)).toBe('older')
	})
})

describe('countBy', () => {
	it('counts each key, uses the empty key, and sorts by size', () => {
		const tasks = [
			task(1, {labels: [{title: 'a'}, {title: 'b'}] as TaskResponse['labels'], due_date: daysAgo(1)}),
			task(2, {labels: [{title: 'b'}] as TaskResponse['labels']}),
			task(3),
		]
		expect(countBy(tasks, t => t.labels.map(l => l.title ?? ''), now, 'none')).toEqual([
			{key: 'b', open: 2, overdue: 1},
			{key: 'a', open: 1, overdue: 1},
			{key: 'none', open: 1, overdue: 0},
		])
	})

	it('folds the tail into one row', () => {
		const rows = [{key: 'a', open: 5, overdue: 1}, {key: 'b', open: 2, overdue: 0}, {key: 'c', open: 1, overdue: 1}]
		expect(topRows(rows, 1, 'other')).toEqual([{key: 'a', open: 5, overdue: 1}, {key: 'other', open: 3, overdue: 1}])
		expect(topRows(rows, 5, 'other')).toEqual(rows)
	})
})
