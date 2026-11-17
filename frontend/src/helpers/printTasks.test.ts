import {describe, expect, it} from 'vitest'
import type {TaskResponse} from '@/client/queries/tasks'
import {DEFAULT_PRINT_COLUMNS, descriptionToText, dueBucket, groupTasks, parseColumns, parseDueDate, pickOption, serializeColumns, sortTasks} from './printTasks'

function task(id: number, fields: Partial<TaskResponse> = {}): TaskResponse {
	return {
		id,
		title: `Task ${id}`,
		description: '',
		done: false,
		priority: 0,
		project_id: 1,
		due_date: '0001-01-01T00:00:00Z',
		labels: [],
		assignees: [],
		...fields,
	} as TaskResponse
}

const now = new Date(2026, 10, 17, 9, 0) // Tue 17 Nov 2026, 09:00 local

describe('parseDueDate', () => {
	it('treats the zero time and empty values as no date', () => {
		expect(parseDueDate('0001-01-01T00:00:00Z')).toBeNull()
		expect(parseDueDate(null)).toBeNull()
		expect(parseDueDate('')).toBeNull()
	})

	it('parses a real date', () => {
		expect(parseDueDate('2026-11-20T15:00:00Z')).toBeInstanceOf(Date)
	})
})

describe('pickOption', () => {
	it('falls back for unknown values', () => {
		expect(pickOption('bogus', ['a', 'b'] as const, 'a')).toBe('a')
		expect(pickOption(['b'], ['a', 'b'] as const, 'a')).toBe('a')
		expect(pickOption('b', ['a', 'b'] as const, 'a')).toBe('b')
	})
})

describe('dueBucket', () => {
	it('sorts tasks into due buckets', () => {
		const at = (d: Date) => task(1, {due_date: d.toISOString()})
		expect(dueBucket(at(new Date(2026, 10, 16)), now)).toBe('overdue')
		expect(dueBucket(at(new Date(2026, 10, 17, 17)), now)).toBe('today')
		expect(dueBucket(at(new Date(2026, 10, 20)), now)).toBe('thisWeek')
		expect(dueBucket(at(new Date(2026, 11, 20)), now)).toBe('later')
		expect(dueBucket(task(1), now)).toBe('none')
	})
})

describe('sortTasks', () => {
	const a = task(1, {title: 'b', due_date: new Date(2026, 10, 20).toISOString(), priority: 1})
	const b = task(2, {title: 'a', due_date: new Date(2026, 10, 18).toISOString(), priority: 1})
	const c = task(3, {title: 'c', priority: 5})

	it('puts the earliest due first and undated last', () => {
		expect(sortTasks([c, a, b], 'due').map(t => t.id)).toEqual([2, 1, 3])
	})

	it('sorts by priority, highest first', () => {
		expect(sortTasks([a, b, c], 'priority').map(t => t.id)).toEqual([3, 2, 1])
	})

	it('sorts by title', () => {
		expect(sortTasks([a, c, b], 'title').map(t => t.id)).toEqual([2, 1, 3])
	})
})

describe('groupTasks', () => {
	it('returns one group when not grouping', () => {
		expect(groupTasks([task(1), task(2)], 'none', now)).toEqual([{key: 'all', tasks: [task(1), task(2)]}])
		expect(groupTasks([], 'none', now)).toEqual([])
	})

	it('groups by project ordered by title, keeping task order', () => {
		const titles: Record<number, string> = {1: 'Zeta', 2: 'Alpha'}
		const groups = groupTasks(
			[task(1, {project_id: 1}), task(2, {project_id: 2}), task(3, {project_id: 1})],
			'project',
			now,
			id => titles[id],
		)
		expect(groups.map(g => [g.key, g.tasks.map(t => t.id)])).toEqual([
			['project:2', [2]],
			['project:1', [1, 3]],
		])
	})

	it('groups by due bucket in time order', () => {
		const groups = groupTasks(
			[task(1), task(2, {due_date: new Date(2026, 10, 1).toISOString()})],
			'due',
			now,
		)
		expect(groups.map(g => g.key)).toEqual(['due:overdue', 'due:none'])
	})

	it('groups by priority, highest first', () => {
		const groups = groupTasks([task(1, {priority: 1}), task(2, {priority: 4})], 'priority', now)
		expect(groups.map(g => g.key)).toEqual(['priority:4', 'priority:1'])
	})
})

describe('descriptionToText', () => {
	it('keeps paragraphs and list items as lines', () => {
		expect(descriptionToText('<p>Call <b>Bob</b></p><ul><li><p>one</p></li><li>two</li></ul>'))
			.toBe('Call Bob\n• one\n• two')
	})

	it('handles empty input', () => {
		expect(descriptionToText('')).toBe('')
		expect(descriptionToText('<p></p>')).toBe('')
	})
})

describe('columns', () => {
	it('uses the defaults when nothing is chosen', () => {
		expect(parseColumns(undefined)).toEqual(DEFAULT_PRINT_COLUMNS)
		expect(parseColumns('')).toEqual(DEFAULT_PRINT_COLUMNS)
	})

	it('keeps known columns in print order and drops unknown ones', () => {
		expect(parseColumns('labels,bogus,due')).toEqual(['due', 'labels'])
	})

	it('round-trips through the URL, including no columns', () => {
		expect(parseColumns(serializeColumns(['labels', 'start']))).toEqual(['start', 'labels'])
		expect(serializeColumns([])).toBe('none')
		expect(parseColumns('none')).toEqual([])
	})
})
