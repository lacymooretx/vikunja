<template>
	<div
		class="print-tasks has-text-start"
		:class="`is-${detail}`"
	>
		<Card
			class="print-options d-print-none"
			:title="$t('task.print.options')"
		>
			<div class="print-options-grid">
				<FormField :label="$t('task.print.scope')">
					<FormSelect
						:model-value="projectId"
						:options="projectOptions"
						@update:modelValue="v => setOption('project', String(v))"
					/>
				</FormField>
				<FormField :label="$t('task.print.detail')">
					<FormSelect
						:model-value="detail"
						:options="detailOptions"
						@update:modelValue="v => setOption('detail', String(v))"
					/>
				</FormField>
				<FormField :label="$t('task.print.groupBy')">
					<FormSelect
						:model-value="group"
						:options="groupOptions"
						@update:modelValue="v => setOption('group', String(v))"
					/>
				</FormField>
				<FormField :label="$t('task.print.sortBy')">
					<FormSelect
						:model-value="sort"
						:options="sortOptions"
						@update:modelValue="v => setOption('sort', String(v))"
					/>
				</FormField>
			</div>
			<FormField :label="$t('project.table.columns')">
				<div class="print-columns">
					<FancyCheckbox
						v-for="col in PRINT_COLUMNS"
						:key="col"
						:model-value="columns.includes(col)"
						@update:modelValue="v => toggleColumn(col, v)"
					>
						{{ columnLabel(col) }}
					</FancyCheckbox>
				</div>
			</FormField>
			<div class="print-options-row">
				<FancyCheckbox
					:model-value="onlyMine"
					@update:modelValue="v => setOption('mine', v ? 'true' : 'false')"
				>
					{{ $t('task.print.onlyMine') }}
				</FancyCheckbox>
				<XButton
					icon="print"
					:disabled="loading"
					@click="print"
				>
					{{ $t('task.print.print') }}
				</XButton>
			</div>
		</Card>

		<header class="print-header">
			<h1 class="title is-4 mbe-1">
				{{ heading }}
			</h1>
			<p class="print-meta">
				{{ $t('task.print.count', {count: visibleTasks.length}, visibleTasks.length) }}
				· {{ $t('task.print.printedAt', {date: printedAt}) }}
			</p>
		</header>

		<div
			v-if="loading"
			class="spinner is-loading"
		/>
		<p
			v-else-if="visibleTasks.length === 0"
			class="has-text-centered mbs-4"
		>
			{{ $t('task.show.noTasks') }}
		</p>

		<!-- Table: one table for every group so the columns line up on every page -->
		<table
			v-else-if="detail === 'standard'"
			class="print-table"
		>
			<thead>
				<tr>
					<th class="col-box" />
					<th class="col-title">
						{{ $t('task.attributes.title') }}
					</th>
					<th
						v-for="col in fieldColumns"
						:key="col"
						:class="`col-${col}`"
					>
						{{ columnLabel(col) }}
					</th>
				</tr>
			</thead>
			<tbody
				v-for="g in groups"
				:key="g.key"
			>
				<tr
					v-if="group !== 'none'"
					class="print-group-row"
				>
					<th :colspan="fieldColumns.length + 2">
						{{ groupLabel(g.key) }}
						<span class="print-group-count">({{ g.tasks.length }})</span>
					</th>
				</tr>
				<tr
					v-for="task in g.tasks"
					:key="task.id"
				>
					<td class="col-box">
						<span
							class="print-box"
							aria-hidden="true"
						/>
					</td>
					<td class="col-title">
						<span
							v-if="showIdentifier && task.identifier"
							class="print-identifier"
						>{{ task.identifier }}</span>
						{{ task.title }}
					</td>
					<td
						v-for="col in fieldColumns"
						:key="col"
						:class="[`col-${col}`, {'is-overdue': col === 'due' && isOverdue(task)}]"
					>
						{{ cellText(task, col) }}
					</td>
				</tr>
			</tbody>
		</table>

		<template v-else>
			<section
				v-for="g in groups"
				:key="g.key"
				class="print-group"
			>
				<h2
					v-if="group !== 'none'"
					class="print-group-title"
				>
					{{ groupLabel(g.key) }}
					<span class="print-group-count">({{ g.tasks.length }})</span>
				</h2>

				<!-- Compact: one line per task, like a checklist -->
				<ul
					v-if="detail === 'compact'"
					class="print-checklist"
				>
					<li
						v-for="task in g.tasks"
						:key="task.id"
					>
						<span
							class="print-box"
							aria-hidden="true"
						/>
						<span class="print-title">
							<span
								v-if="showIdentifier && task.identifier"
								class="print-identifier"
							>{{ task.identifier }}</span>
							{{ task.title }}
						</span>
						<span
							v-for="col in fieldColumns.filter(c => cellText(task, c))"
							:key="col"
							class="print-inline-field"
							:class="{'is-overdue': col === 'due' && isOverdue(task)}"
						>{{ cellText(task, col) }}</span>
					</li>
				</ul>

				<!-- Full: one block per task with its description -->
				<template v-else>
					<article
						v-for="task in g.tasks"
						:key="task.id"
						class="print-task"
					>
						<h3 class="print-task-title">
							<span
								class="print-box"
								aria-hidden="true"
							/>
							<span
								v-if="showIdentifier && task.identifier"
								class="print-identifier"
							>{{ task.identifier }}</span>
							{{ task.title }}
						</h3>
						<dl class="print-task-meta">
							<template
								v-for="col in fieldColumns.filter(c => cellText(task, c))"
								:key="col"
							>
								<dt>{{ columnLabel(col) }}</dt>
								<dd :class="{'is-overdue': col === 'due' && isOverdue(task)}">
									{{ cellText(task, col) }}
								</dd>
							</template>
						</dl>
						<p
							v-if="descriptionToText(task.description)"
							class="print-task-description"
						>
							{{ descriptionToText(task.description) }}
						</p>
					</article>
				</template>
			</section>
		</template>
	</div>
</template>

<script setup lang="ts">
import {computed, watchEffect} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {useI18n} from 'vue-i18n'
import {useQuery} from '@tanstack/vue-query'

import FormField from '@/components/input/FormField.vue'
import FormSelect from '@/components/input/FormSelect.vue'
import FancyCheckbox from '@/components/input/FancyCheckbox.vue'
import {allTasksQuery, type TaskResponse} from '@/client/queries/tasks'
import {useAuthStore} from '@/stores/auth'
import {useProjects} from '@/composables/useProjects'
import {setTitle} from '@/helpers/setTitle'
import {getDisplayName} from '@/helpers/user'
import {formatDate} from '@/helpers/time/formatDate'
import {
	PRINT_DETAIL,
	PRINT_GROUP,
	PRINT_SORT,
	PRINT_COLUMNS,
	type PrintColumn,
	parseColumns,
	serializeColumns,
	descriptionToText,
	groupTasks,
	parseDueDate,
	pickOption,
	sortTasks,
} from '@/helpers/printTasks'

const {t} = useI18n({useScope: 'global'})
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const projectList = useProjects()

// Every option lives in the URL so a print layout can be bookmarked.
const detail = computed(() => pickOption(route.query.detail, PRINT_DETAIL, 'standard'))
const group = computed(() => pickOption(route.query.group, PRINT_GROUP, 'project'))
const sort = computed(() => pickOption(route.query.sort, PRINT_SORT, 'due'))
const onlyMine = computed(() => route.query.mine === 'true')
const projectId = computed(() => {
	const id = Number(route.query.project)
	return Number.isInteger(id) && id > 0 ? id : 0
})

const columns = computed(() => parseColumns(route.query.cols))
const showIdentifier = computed(() => columns.value.includes('identifier'))
/** The selected columns that get a cell of their own; project is left out when it is already the group heading. */
const fieldColumns = computed(() => columns.value.filter(c =>
	c !== 'identifier' && !(c === 'project' && group.value === 'project')))

function toggleColumn(col: PrintColumn, on: boolean) {
	const next = on ? [...columns.value, col] : columns.value.filter(c => c !== col)
	setOption('cols', serializeColumns(next))
}

function setOption(key: string, value: string) {
	router.replace({query: {...route.query, [key]: value}})
}

const query = useQuery(computed(() => ({
	...allTasksQuery({
		project: null,
		params: {
			filter: 'done = false',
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

/** The chosen project and all projects below it. */
const projectScope = computed<Set<number> | null>(() => {
	if (projectId.value === 0) return null
	const ids = new Set([projectId.value])
	let added = true
	while (added) {
		added = false
		for (const p of realProjects.value) {
			if (!ids.has(p.id) && ids.has(p.parent_project_id)) {
				ids.add(p.id)
				added = true
			}
		}
	}
	return ids
})

const visibleTasks = computed(() => {
	const myId = authStore.info?.id
	const filtered = (query.data.value ?? []).filter(task =>
		(projectScope.value === null || projectScope.value.has(task.project_id)) &&
		(!onlyMine.value || task.assignees.some(a => a.id === myId)),
	)
	return sortTasks(filtered, sort.value)
})

const now = new Date()
const printedAt = formatDate(now, 'lll')

const groups = computed(() => groupTasks(visibleTasks.value, group.value, now, projectPath))

function projectPath(id: number): string {
	const project = projectList.projects[id]
	if (!project) return `#${id}`
	return projectList.getAncestors(project).map(p => p.title).join(' › ')
}

const projectOptions = computed(() => [
	{value: 0, label: t('task.print.allProjects')},
	...realProjects.value
		.filter(p => !p.is_archived)
		.map(p => ({value: p.id, label: projectPath(p.id)}))
		.sort((a, b) => a.label.localeCompare(b.label)),
])

const detailOptions = computed(() => PRINT_DETAIL.map(value => ({value, label: t(`task.print.details.${value}`)})))
const groupOptions = computed(() => PRINT_GROUP.map(value => ({value, label: t(`task.print.groups.${value}`)})))
const sortOptions = computed(() => PRINT_SORT.map(value => ({value, label: t(`task.print.sorts.${value}`)})))

const heading = computed(() => {
	const scope = projectId.value ? projectPath(projectId.value) : t('task.print.allProjects')
	return t('task.print.heading', {scope})
})

const PRIORITY_KEYS = ['unset', 'low', 'medium', 'high', 'urgent', 'doNow']
function priorityText(priority: number): string {
	return priority > 0 ? t(`task.priority.${PRIORITY_KEYS[priority] ?? 'unset'}`) : ''
}

function groupLabel(key: string): string {
	const [kind, value] = key.split(':')
	if (kind === 'project') return projectPath(Number(value))
	if (kind === 'due') return t(`task.print.due.${value}`)
	if (kind === 'priority') {
		return Number(value) > 0 ? priorityText(Number(value)) : t('task.print.noPriority')
	}
	return ''
}

function isOverdue(task: TaskResponse): boolean {
	const due = parseDueDate(task.due_date)
	return due !== null && due < now
}

function dateText(value: string | null | undefined): string {
	const date = parseDueDate(value)
	return date ? formatDate(date, 'll') : ''
}

const COLUMN_LABELS: Record<PrintColumn, string> = {
	identifier: 'misc.id',
	project: 'task.attributes.project',
	due: 'task.attributes.dueDate',
	start: 'task.attributes.startDate',
	end: 'task.attributes.endDate',
	priority: 'task.attributes.priority',
	progress: 'task.attributes.percentDone',
	assignees: 'task.attributes.assignees',
	labels: 'task.attributes.labels',
}

function columnLabel(col: PrintColumn): string {
	return t(COLUMN_LABELS[col])
}

function cellText(task: TaskResponse, col: PrintColumn): string {
	switch (col) {
		case 'identifier': return task.identifier
		case 'project': return projectPath(task.project_id)
		case 'due': return dueText(task)
		case 'start': return dateText(task.start_date)
		case 'end': return dateText(task.end_date)
		case 'priority': return priorityText(task.priority)
		case 'progress': return task.percent_done > 0 ? `${Math.round(task.percent_done * 100)}%` : ''
		case 'assignees': return assigneeText(task)
		case 'labels': return labelText(task)
	}
}

function dueText(task: TaskResponse): string {
	return dateText(task.due_date)
}

function assigneeText(task: TaskResponse): string {
	return task.assignees.map(getDisplayName).join(', ')
}

function labelText(task: TaskResponse): string {
	return task.labels.map(l => l.title).join(', ')
}

function print() {
	window.print()
}

watchEffect(() => setTitle(heading.value))
</script>

<style lang="scss" scoped>
.print-tasks {
	max-inline-size: 60rem;
	margin: 0 auto;
}

.print-options-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
	gap: 0 1rem;
}

.print-options-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
}

.print-header {
	margin-block-end: 1rem;
}

.print-meta {
	color: var(--grey-500);
	font-size: .875rem;
}

.print-group {
	margin-block-end: 1.25rem;
}

.print-group-title {
	font-size: 1.1rem;
	font-weight: 600 !important;
	border-block-end: 2px solid currentColor;
	padding-block-end: .2rem;
	margin-block-end: .5rem;
	break-after: avoid;
}

.print-group-count {
	font-weight: 400;
	color: var(--grey-500);
	font-size: .9rem;
}

.print-box {
	display: inline-block;
	inline-size: .9em;
	block-size: .9em;
	border: 1.5px solid currentColor;
	border-radius: 2px;
	flex-shrink: 0;
	vertical-align: -.1em;
}

.print-identifier {
	font-family: monospace;
	font-size: .85em;
	color: var(--grey-500);
	margin-inline-end: .35em;
}

.is-overdue {
	color: var(--danger);
	font-weight: 600;
}

.print-checklist {
	list-style: none;
	margin: 0;

	li {
		display: flex;
		align-items: baseline;
		gap: .6rem;
		padding: .25rem 0;
		border-block-end: 1px dotted var(--grey-300);
		break-inside: avoid;
	}

	.print-title {
		flex: 1;
	}
}

.print-table {
	inline-size: 100%;
	border-collapse: collapse;
	font-size: .9rem;

	th, td {
		text-align: start;
		padding: .3rem .5rem;
		border-block-end: 1px solid var(--grey-300);
		vertical-align: top;
	}

	thead th {
		font-weight: 600;
		border-block-end-width: 2px;
		white-space: nowrap;
	}

	thead {
		display: table-header-group; // repeat the header on every printed page
	}

	tr {
		break-inside: avoid;
	}

	// Short values stay on one line; the title takes the remaining width.
	td {
		white-space: nowrap;
	}

	.col-box {
		inline-size: 1.75rem;
	}

	.col-title {
		white-space: normal;
		inline-size: auto;
	}

	.col-project,
	.col-assignees,
	.col-labels {
		white-space: normal;
	}

	.col-project {
		inline-size: 16%;
	}

	.col-assignees {
		inline-size: 12%;
	}

	.col-labels {
		inline-size: 24%;
	}
}

.print-group-row th {
	padding-block-start: 1rem;
	font-size: 1.05rem;
	font-weight: 600;
	border-block-end: 2px solid currentColor;
	break-after: avoid;
}

.print-columns {
	display: flex;
	flex-wrap: wrap;
	gap: .25rem 1rem;
}

.print-inline-field {
	min-inline-size: 6.5rem;
	text-align: end;
	font-size: .875rem;
	white-space: nowrap;
	color: var(--grey-600);
}

.print-task {
	padding: .5rem 0 .75rem;
	border-block-end: 1px solid var(--grey-300);
	break-inside: avoid;
}

.print-task-title {
	display: flex;
	align-items: baseline;
	gap: .5rem;
	font-size: 1rem;
	font-weight: 600 !important;
	margin-block-end: .25rem;
}

.print-task-meta {
	display: grid;
	grid-template-columns: max-content 1fr;
	gap: .1rem .75rem;
	font-size: .85rem;
	margin: 0 0 .35rem 1.4rem;

	dt {
		color: var(--grey-500);
	}

	dd {
		margin: 0;
	}
}

.print-task-description {
	white-space: pre-line;
	font-size: .875rem;
	margin-inline-start: 1.4rem;
}

@media print {
	.print-tasks {
		max-inline-size: none;
		color: #000000;
		font-size: 11pt;
	}

	.print-meta,
	.print-group-count,
	.print-identifier,
	.print-task-meta dt {
		color: #444444;
	}

	.is-overdue {
		color: #000000;
		text-decoration: underline;
	}
}
</style>

<style lang="scss">
// The page sits next to the sidebar on screen; on paper use the full width.
@media print {
	#main-content.tasks\.print {
		margin: 0 !important;
		padding: 0 !important;
	}
}
</style>
