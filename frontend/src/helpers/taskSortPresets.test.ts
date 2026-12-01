import {describe, expect, it} from 'vitest'
import {
	TASK_SORT_PRESETS,
	findTaskSortPreset,
	isTaskSortPresetKey,
	sortByFromParams,
	taskSortParams,
} from './taskSortPresets'

describe('taskSortPresets', () => {
	it('pairs every sort field with an order', () => {
		for (const preset of TASK_SORT_PRESETS) {
			expect(preset.order_by).toHaveLength(preset.sort_by.length)
		}
	})

	it('returns empty params for manual order', () => {
		expect(taskSortParams(null)).toEqual({sort_by: [], order_by: []})
	})

	it('returns the priority preset as high first, then soonest due', () => {
		expect(taskSortParams('priority')).toEqual({
			sort_by: ['priority', 'due_date'],
			order_by: ['desc', 'asc'],
		})
	})

	it('returns copies so callers cannot change the presets', () => {
		const params = taskSortParams('title')
		params.sort_by?.push('id')
		expect(taskSortParams('title').sort_by).toEqual(['title'])
	})

	it('finds the preset a stored sort matches', () => {
		for (const preset of TASK_SORT_PRESETS) {
			expect(findTaskSortPreset(preset.sort_by, preset.order_by)).toBe(preset.key)
		}
	})

	it('treats a missing order as ascending', () => {
		expect(findTaskSortPreset(['title'], [])).toBe('title')
	})

	it('returns null for an empty or custom sort', () => {
		expect(findTaskSortPreset([], [])).toBeNull()
		expect(findTaskSortPreset(undefined, undefined)).toBeNull()
		expect(findTaskSortPreset(['priority'], ['asc'])).toBeNull()
		expect(findTaskSortPreset(['percent_done'], ['desc'])).toBeNull()
	})

	it('recognises preset keys', () => {
		expect(isTaskSortPresetKey('priority')).toBe(true)
		expect(isTaskSortPresetKey('manual')).toBe(false)
		expect(isTaskSortPresetKey(undefined)).toBe(false)
	})

	it('turns stored params into a field-to-order map', () => {
		expect(sortByFromParams(['priority', 'due_date'], ['desc'])).toEqual({priority: 'desc', due_date: 'asc'})
		expect(sortByFromParams([], [])).toBeNull()
		expect(sortByFromParams(null, null)).toBeNull()
	})
})
