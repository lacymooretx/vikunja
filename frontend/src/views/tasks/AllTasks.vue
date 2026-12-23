<template>
	<div class="all-tasks has-text-start">
		<header class="all-tasks-header">
			<h1 class="title is-4 mbe-1">
				{{ $t('task.all.title') }}
			</h1>
			<p
				v-if="!loading"
				class="all-tasks-count"
				aria-live="polite"
			>
				{{ $t('task.all.count', {count: visibleTasks.length}, visibleTasks.length) }}
			</p>
		</header>

		<div class="all-tasks-controls">
			<FormField :label="$t('task.print.sortBy')">
				<div class="sort-control">
					<FormSelect
						:model-value="sort"
						:options="sortOptions"
						:aria-label="$t('task.print.sortBy')"
						@update:modelValue="v => setSort(v as AllTasksSort)"
					/>
					<XButton
						variant="secondary"
						:icon="order === 'asc' ? 'sort-up' : 'sort-down'"
						@click="flipOrder"
					>
						{{ orderLabel }}
					</XButton>
				</div>
			</FormField>
			<FormField :label="$t('task.print.scope')">
				<FormSelect
					:model-value="projectId"
					:options="projectOptions"
					@update:modelValue="v => settings.project = Number(v)"
				/>
			</FormField>
			<FormField
				v-model="search"
				:label="$t('task.all.search')"
				type="search"
			/>
			<div class="all-tasks-toggles">
				<FancyCheckbox v-model="settings.mine">
					{{ $t('task.print.onlyMine') }}
				</FancyCheckbox>
				<FancyCheckbox v-model="settings.done">
					{{ $t('project.table.showDone') }}
				</FancyCheckbox>
			</div>
		</div>

		<Message
			v-if="query.isError.value"
			variant="danger"
		>
			{{ getErrorText(query.error.value) }}
		</Message>
		<div
			v-else-if="loading"
			class="spinner is-loading"
		/>
		<p v-else-if="visibleTasks.length === 0">
			{{ $t('task.show.noTasks') }}
		</p>
		<Card
			v-else
			:padding="false"
			:has-content="false"
		>
			<div class="has-horizontal-overflow">
				<table class="table is-hoverable is-fullwidth mbe-0">
					<thead>
						<tr>
							<th>#</th>
							<th
								v-for="column in columns"
								:key="column"
								:aria-sort="ariaSort(column)"
							>
								{{ sortLabel(column) }}
								<Sort
									:order="sort === column ? order : 'none'"
									:label="sortLabel(column)"
									@click="sort === column ? flipOrder() : setSort(column)"
								/>
							</th>
							<th>{{ $t('task.attributes.labels') }}</th>
						</tr>
					</thead>
					<tbody>
						<tr
							v-for="task in visibleTasks"
							:key="task.id"
							:class="{'is-done': task.done}"
						>
							<td class="nowrap">
								<RouterLink :to="{name: 'task.detail', params: {id: task.id}}">
									{{ getTaskIdentifier(task) }}
								</RouterLink>
							</td>
							<template
								v-for="column in columns"
								:key="column"
							>
								<td
									v-if="column === 'title'"
									class="title-cell"
								>
									<RouterLink :to="{name: 'task.detail', params: {id: task.id}}">
										{{ task.title }}
									</RouterLink>
								</td>
								<td v-else-if="column === 'project'">
									<RouterLink :to="{name: 'project.index', params: {projectId: task.project_id}}">
										{{ names.project(task) }}
									</RouterLink>
								</td>
								<td
									v-else-if="column === 'priority'"
									class="nowrap"
								>
									<PriorityLabel
										v-if="task.priority > 0"
										:priority="task.priority"
										show-all
									/>
								</td>
								<td v-else-if="column === 'assignee'">
									<AssigneeList
										v-if="task.assignees.length > 0"
										:assignees="task.assignees"
										:avatar-size="28"
										inline
									/>
								</td>
								<DateTableCell
									v-else
									class="nowrap"
									:class="{'is-overdue': column === 'due_date' && isOverdue(task)}"
									:date="parseDueDate(task[column]) ?? undefined"
								/>
							</template>
							<td>
								<Labels :labels="task.labels" />
							</td>
						</tr>
					</tbody>
				</table>
			</div>
		</Card>
	</div>
</template>

<script setup lang="ts">
import {computed, ref} from 'vue'
import {useI18n} from 'vue-i18n'
import {useQuery} from '@tanstack/vue-query'
import {useNow, useStorage} from '@vueuse/core'

import FormField from '@/components/input/FormField.vue'
import FormSelect from '@/components/input/FormSelect.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import Message from '@/components/misc/Message.vue'
import Sort from '@/components/tasks/partials/Sort.vue'
import PriorityLabel from '@/components/tasks/partials/PriorityLabel.vue'
import AssigneeList from '@/components/tasks/partials/AssigneeList.vue'
import DateTableCell from '@/components/tasks/partials/DateTableCell.vue'
import Labels from '@/components/tasks/partials/Labels.vue'
import {allTasksQuery, type TaskResponse} from '@/client/queries/tasks'
import {useAuthStore} from '@/stores/auth'
import {useProjects} from '@/composables/useProjects'
import {useTitle} from '@/composables/useTitle'
import {getErrorText} from '@/message'
import {getDisplayName} from '@/helpers/user'
import {getTaskIdentifier} from '@/helpers/task'
import {parseDueDate} from '@/helpers/printTasks'
import {
	ALL_TASKS_SORTS,
	type AllTasksOrder,
	type AllTasksSort,
	type SortNames,
	isAllTasksSort,
	matchesSearch,
	sortAllTasks,
} from '@/helpers/allTasks'

const {t} = useI18n({useScope: 'global'})
useTitle(() => t('task.all.title'))

const authStore = useAuthStore()
const projectList = useProjects()
const now = useNow({interval: 60_000})
const search = ref('')

// Remembered in this browser, so the page reopens the way it was left.
const settings = useStorage('allTasksView', {
	sort: 'due_date' as string,
	order: 'asc' as AllTasksOrder,
	project: 0,
	mine: false,
	done: false,
}, undefined, {mergeDefaults: true})

const SORT_LABELS: Record<AllTasksSort, string> = {
	due_date: 'task.attributes.dueDate',
	created: 'task.attributes.created',
	updated: 'task.attributes.updated',
	priority: 'task.attributes.priority',
	title: 'task.attributes.title',
	project: 'task.attributes.project',
	assignee: 'task.attributes.assignees',
	start_date: 'task.attributes.startDate',
	done_at: 'task.attributes.doneAt',
}

function sortLabel(field: AllTasksSort): string {
	return t(SORT_LABELS[field])
}

const sortFields = computed(() => (Object.keys(ALL_TASKS_SORTS) as AllTasksSort[])
	.filter(field => field !== 'done_at' || settings.value.done))
const sortOptions = computed(() => sortFields.value.map(value => ({value, label: sortLabel(value)})))
// Falls back when the stored field is unknown or its column is hidden.
const sort = computed<AllTasksSort>(() => {
	const stored = settings.value.sort
	return isAllTasksSort(stored) && sortFields.value.includes(stored) ? stored : 'due_date'
})
const order = computed<AllTasksOrder>(() => settings.value.order === 'desc' ? 'desc' : 'asc')

const orderLabel = computed(() => {
	if (sort.value === 'priority') return t(order.value === 'desc' ? 'task.all.order.highest' : 'task.all.order.lowest')
	if (['title', 'project', 'assignee'].includes(sort.value)) return t(order.value === 'asc' ? 'task.all.order.az' : 'task.all.order.za')
	return t(order.value === 'asc' ? 'task.all.order.earliest' : 'task.all.order.latest')
})

function setSort(field: AllTasksSort) {
	settings.value.sort = field
	settings.value.order = ALL_TASKS_SORTS[field]
}

function flipOrder() {
	settings.value.sort = sort.value
	settings.value.order = order.value === 'asc' ? 'desc' : 'asc'
}

function ariaSort(field: AllTasksSort): 'ascending' | 'descending' | undefined {
	if (sort.value !== field) return undefined
	return order.value === 'asc' ? 'ascending' : 'descending'
}

const columns = computed<AllTasksSort[]>(() => [
	'title',
	'project',
	'priority',
	'due_date',
	'created',
	'updated',
	...(sort.value === 'start_date' ? ['start_date' as const] : []),
	...(settings.value.done ? ['done_at' as const] : []),
	'assignee',
])

const query = useQuery(computed(() => ({
	...allTasksQuery({
		project: null,
		params: {
			// Open tasks use the same query as the print and stats pages, so they share a cache.
			filter: settings.value.done ? '' : 'done = false',
			filter_include_nulls: false,
			sort_by: ['due_date', 'id'],
			order_by: ['asc', 'desc'],
			q: '',
		},
	}),
	enabled: authStore.authenticated,
})))
const loading = computed(() => query.isPending.value)

const realProjects = computed(() => projectList.projectsArray.filter(p => p.id > 0))

const projectPaths = computed(() => new Map(realProjects.value.map(p =>
	[p.id, projectList.getAncestors(p).map(ancestor => ancestor.title).join(' › ')])))

const names: SortNames = {
	project: task => projectPaths.value.get(task.project_id) ?? `#${task.project_id}`,
	assignee: task => task.assignees.map(user => getDisplayName(user)).join(', '),
}

const projectOptions = computed(() => [
	{value: 0, label: t('task.print.allProjects')},
	...realProjects.value
		.filter(p => !p.is_archived)
		.map(p => ({value: p.id, label: projectPaths.value.get(p.id) ?? p.title}))
		.sort((a, b) => a.label.localeCompare(b.label)),
])

// A remembered project may have been deleted or archived since.
const projectId = computed(() =>
	projectOptions.value.some(option => option.value === settings.value.project) ? settings.value.project : 0)

/** The chosen project and all projects below it. */
const projectScope = computed<Set<number> | null>(() => {
	if (projectId.value === 0) return null
	return new Set(realProjects.value
		.filter(p => projectList.getAncestors(p).some(ancestor => ancestor.id === projectId.value))
		.map(p => p.id))
})

const visibleTasks = computed(() => {
	const myId = authStore.info?.id
	const filtered = (query.data.value ?? []).filter(task =>
		(projectScope.value === null || projectScope.value.has(task.project_id)) &&
		(!settings.value.mine || task.assignees.some(user => user.id === myId)) &&
		matchesSearch(task, search.value, names),
	)
	return sortAllTasks(filtered, sort.value, order.value, names)
})

function isOverdue(task: TaskResponse): boolean {
	const due = parseDueDate(task.due_date)
	return !task.done && due !== null && due < now.value
}
</script>

<style lang="scss" scoped>
.all-tasks-header {
	margin-block-end: .75rem;
}

.all-tasks-count {
	color: var(--text-muted);
	font-size: .875rem;
}

.all-tasks-controls {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: .75rem 1.5rem;
	margin-block-end: 1rem;

	:deep(.field) {
		margin-block-end: 0;
	}
}

.sort-control {
	display: flex;
	gap: .5rem;
}

.all-tasks-toggles {
	display: flex;
	flex-wrap: wrap;
	gap: .25rem 1rem;
}

.table {
	background: transparent;

	th {
		white-space: nowrap;
	}
}

.nowrap {
	white-space: nowrap;
}

.title-cell {
	min-inline-size: 16rem;
}

.is-done .title-cell {
	text-decoration: line-through;
}

.is-overdue {
	color: var(--danger-text);
}
</style>
