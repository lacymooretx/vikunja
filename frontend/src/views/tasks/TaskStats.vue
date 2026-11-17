<template>
	<div class="task-stats has-text-start">
		<header class="stats-header">
			<h1 class="title is-4 mbe-1">
				{{ heading }}
			</h1>
			<p class="stats-meta">
				{{ $t('task.stats.asOf', {date: asOf}) }}
			</p>
		</header>

		<div class="stats-filters">
			<FormField :label="$t('task.print.scope')">
				<FormSelect
					:model-value="projectId"
					:options="projectOptions"
					@update:modelValue="v => setOption('project', String(v))"
				/>
			</FormField>
			<FancyCheckbox
				:model-value="onlyMine"
				@update:modelValue="v => setOption('mine', v ? 'true' : 'false')"
			>
				{{ $t('task.print.onlyMine') }}
			</FancyCheckbox>
		</div>

		<div
			v-if="loading"
			class="spinner is-loading"
		/>
		<template v-else>
			<!-- Headline numbers -->
			<section
				class="stats-tiles"
				:aria-label="$t('task.stats.summary')"
			>
				<div
					v-for="tile in tiles"
					:key="tile.key"
					class="stats-tile"
					:class="{'is-alert': tile.alert}"
				>
					<span class="stats-tile-label">{{ tile.label }}</span>
					<span class="stats-tile-value">{{ tile.value }}</span>
					<span
						v-if="tile.note"
						class="stats-tile-note"
					>{{ tile.note }}</span>
				</div>
			</section>

			<!-- Created vs finished per week -->
			<Card :title="$t('task.stats.flowTitle', {weeks: STATS_WEEKS})">
				<p class="stats-help">
					{{ $t('task.stats.flowHelp', {created: flowTotals.created, done: flowTotals.done}) }}
				</p>
				<div
					class="flow-legend"
					aria-hidden="true"
				>
					<span><i class="swatch is-created" />{{ $t('task.stats.created') }}</span>
					<span><i class="swatch is-done" />{{ $t('task.stats.finished') }}</span>
				</div>
				<div
					class="flow-chart"
					role="img"
					:aria-label="$t('task.stats.flowTitle', {weeks: STATS_WEEKS})"
				>
					<div
						v-for="w in weeks"
						:key="w.start.getTime()"
						class="flow-week"
						:title="weekTooltip(w)"
					>
						<div class="flow-bars">
							<div
								class="flow-bar is-created"
								:style="{blockSize: barHeight(w.created)}"
							/>
							<div
								class="flow-bar is-done"
								:style="{blockSize: barHeight(w.done)}"
							/>
						</div>
						<span class="flow-label">{{ weekLabel(w.start) }}</span>
					</div>
				</div>
				<details class="stats-table-toggle">
					<summary>{{ $t('task.stats.showTable') }}</summary>
					<table class="table is-narrow is-fullwidth">
						<thead>
							<tr>
								<th>{{ $t('task.stats.weekOf') }}</th>
								<th class="num">
									{{ $t('task.stats.created') }}
								</th>
								<th class="num">
									{{ $t('task.stats.finished') }}
								</th>
								<th class="num">
									{{ $t('task.stats.net') }}
								</th>
							</tr>
						</thead>
						<tbody>
							<tr
								v-for="w in weeks"
								:key="w.start.getTime()"
							>
								<td>{{ weekLabel(w.start) }}</td>
								<td class="num">
									{{ w.created }}
								</td>
								<td class="num">
									{{ w.done }}
								</td>
								<td class="num">
									{{ signed(w.created - w.done) }}
								</td>
							</tr>
						</tbody>
					</table>
				</details>
			</Card>

			<!-- Breakdowns of open tasks -->
			<div class="stats-breakdowns is-wide">
				<Card
					v-for="b in breakdowns"
					:key="b.key"
					:title="b.title"
				>
					<p
						v-if="b.rows.length === 0"
						class="stats-help"
					>
						{{ $t('task.show.noTasks') }}
					</p>
					<table
						v-else
						class="breakdown"
					>
						<thead>
							<tr>
								<th />
								<th class="bar-cell" />
								<th class="num">
									{{ $t('task.stats.open') }}
								</th>
								<th class="num">
									{{ $t('task.stats.overdue') }}
								</th>
							</tr>
						</thead>
						<tbody>
							<tr
								v-for="row in b.rows"
								:key="row.key"
							>
								<th
									class="breakdown-name"
									scope="row"
									:title="b.name(row.key)"
								>
									{{ b.name(row.key) }}
								</th>
								<td class="bar-cell">
									<span
										class="breakdown-bar"
										:style="{inlineSize: `${(row.open / b.max) * 100}%`}"
									/>
								</td>
								<td class="num">
									{{ row.open }}
								</td>
								<td
									class="num"
									:class="{'is-overdue': row.overdue > 0}"
								>
									{{ row.overdue || '' }}
								</td>
							</tr>
						</tbody>
					</table>
				</Card>
			</div>

			<!-- Task lists that need attention -->
			<div class="stats-breakdowns">
				<Card
					v-for="list in taskLists"
					:key="list.key"
					:title="list.title"
				>
					<p
						v-if="list.tasks.length === 0"
						class="stats-help"
					>
						{{ $t('task.show.noTasks') }}
					</p>
					<ol
						v-else
						class="stats-task-list"
					>
						<li
							v-for="task in list.tasks"
							:key="task.id"
						>
							<RouterLink :to="{name: 'task.detail', params: {id: task.id}}">
								<span
									v-if="task.identifier"
									class="stats-identifier"
								>{{ task.identifier }}</span>
								{{ task.title }}
							</RouterLink>
							<span class="stats-task-note">{{ list.note(task) }}</span>
						</li>
					</ol>
				</Card>
			</div>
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
import {parseDueDate} from '@/helpers/printTasks'
import {
	AGE_BUCKETS,
	STATS_WEEKS,
	type CountRow,
	type WeekStat,
	ageBucket,
	countBy,
	summarize,
	topRows,
	weeklyFlow,
} from '@/helpers/taskStats'

const {t} = useI18n({useScope: 'global'})
const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const projectList = useProjects()

const DAY = 24 * 60 * 60 * 1000
const TOP = 12

const onlyMine = computed(() => route.query.mine === 'true')
const projectId = computed(() => {
	const id = Number(route.query.project)
	return Number.isInteger(id) && id > 0 ? id : 0
})

function setOption(key: string, value: string) {
	router.replace({query: {...route.query, [key]: value}})
}

function tasksWhere(filter: string) {
	return useQuery(computed(() => ({
		...allTasksQuery({
			project: null,
			params: {
				filter,
				filter_include_nulls: false,
				sort_by: ['due_date', 'id'],
				order_by: ['asc', 'desc'],
				q: '',
			},
		}),
		enabled: authStore.authenticated,
	})))
}

// Same query as the print page, so the two share a cache.
const openQuery = tasksWhere('done = false')
// Everything finished inside the charted window (a little extra so the oldest week is complete).
const doneQuery = tasksWhere(`done = true && done_at > now-${STATS_WEEKS * 7 + 7}d`)
const loading = computed(() => openQuery.isPending.value || doneQuery.isPending.value)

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

function inScope(tasks: readonly TaskResponse[] | undefined): TaskResponse[] {
	const myId = authStore.info?.id
	return (tasks ?? []).filter(task =>
		(projectScope.value === null || projectScope.value.has(task.project_id)) &&
		(!onlyMine.value || task.assignees.some(a => a.id === myId)),
	)
}

const open = computed(() => inScope(openQuery.data.value))
const done = computed(() => inScope(doneQuery.data.value))

const now = new Date()
const asOf = formatDate(now, 'lll')

const summary = computed(() => summarize(open.value, done.value, now))
const weeks = computed(() => weeklyFlow(open.value, done.value, now))
const flowTotals = computed(() => ({
	created: weeks.value.reduce((n, w) => n + w.created, 0),
	done: weeks.value.reduce((n, w) => n + w.done, 0),
}))

function signed(n: number): string {
	return n > 0 ? `+${n}` : String(n)
}

function days(value: number | null): string {
	if (value === null) return '–'
	return t('task.stats.days', {count: Math.round(value)}, Math.round(value))
}

function versus(last: number, prev: number): string {
	return t('task.stats.vsPrevious', {count: prev})
		+ (last === prev ? '' : ` (${signed(last - prev)})`)
}

const tiles = computed(() => {
	const s = summary.value
	return [
		{key: 'open', label: t('task.stats.open'), value: s.open},
		{key: 'overdue', label: t('task.stats.overdue'), value: s.overdue, alert: s.overdue > 0},
		{key: 'dueToday', label: t('task.stats.dueToday'), value: s.dueToday},
		{key: 'dueWeek', label: t('task.stats.dueWeek'), value: s.dueWeek},
		{key: 'noDue', label: t('task.stats.noDueDate'), value: s.noDueDate},
		{key: 'unassigned', label: t('task.stats.unassigned'), value: s.unassigned},
		{key: 'high', label: t('task.stats.highPriority'), value: s.highPriority},
		{key: 'stale', label: t('task.stats.stale'), value: s.stale},
		{key: 'created', label: t('task.stats.createdLast7'), value: s.createdLast7, note: versus(s.createdLast7, s.createdPrev7)},
		{key: 'done', label: t('task.stats.doneLast7'), value: s.doneLast7, note: versus(s.doneLast7, s.donePrev7)},
		{key: 'age', label: t('task.stats.medianAge'), value: days(s.medianOpenAgeDays)},
		{key: 'finish', label: t('task.stats.medianFinish'), value: days(s.medianDaysToFinish), note: t('task.stats.lastWeeks', {weeks: STATS_WEEKS})},
	]
})

const maxWeek = computed(() => Math.max(1, ...weeks.value.flatMap(w => [w.created, w.done])))

function barHeight(n: number): string {
	return `${(n / maxWeek.value) * 100}%`
}

function weekLabel(start: Date): string {
	return formatDate(start, 'MMM D')
}

function weekTooltip(w: WeekStat): string {
	return t('task.stats.weekTooltip', {week: weekLabel(w.start), created: w.created, done: w.done})
}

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

const heading = computed(() => {
	const scope = projectId.value ? projectPath(projectId.value) : t('task.print.allProjects')
	return t('task.stats.heading', {scope})
})

const PRIORITY_KEYS = ['unset', 'low', 'medium', 'high', 'urgent', 'doNow']
const OTHER = '\u0000other'
const NONE = '\u0000none'

type Breakdown = {key: string, title: string, rows: CountRow[], max: number, name: (key: string) => string}

function breakdown(key: string, title: string, rows: CountRow[], name: (key: string) => string): Breakdown {
	return {key, title, rows, max: Math.max(1, ...rows.map(r => r.open)), name: k => {
		if (k === OTHER) return t('task.stats.other')
		return name(k)
	}}
}

/** Keeps a fixed order of keys (priority, age) and drops empty rows. */
function inOrder(rows: CountRow[], order: readonly string[]): CountRow[] {
	return order.map(k => rows.find(r => r.key === k)).filter((r): r is CountRow => r !== undefined)
}

const breakdowns = computed<Breakdown[]>(() => {
	const tasks = open.value
	const users = new Map(tasks.flatMap(task => task.assignees).map(u => [String(u.id), getDisplayName(u)]))
	return [
		breakdown('project', t('task.stats.byProject'),
			topRows(countBy(tasks, task => [String(task.project_id)], now), TOP, OTHER),
			k => projectPath(Number(k))),
		breakdown('assignee', t('task.stats.byAssignee'),
			topRows(countBy(tasks, task => task.assignees.map(a => String(a.id)), now, NONE), TOP, OTHER),
			k => k === NONE ? t('task.stats.nobody') : users.get(k) ?? k),
		breakdown('priority', t('task.stats.byPriority'),
			inOrder(countBy(tasks, task => [String(task.priority)], now), ['5', '4', '3', '2', '1', '0']),
			k => Number(k) > 0 ? t(`task.priority.${PRIORITY_KEYS[Number(k)] ?? 'unset'}`) : t('task.print.noPriority')),
		breakdown('label', t('task.stats.byLabel'),
			topRows(countBy(tasks, task => task.labels.map(l => l.title ?? ''), now, NONE), TOP, OTHER),
			k => k === NONE ? t('task.stats.noLabel') : k),
		breakdown('age', t('task.stats.byAge'),
			inOrder(countBy(tasks, task => [ageBucket(task, now)], now), AGE_BUCKETS),
			k => t(`task.stats.ages.${k}`)),
	]
})

/** Whole days since `value`; a part day counts as one so nothing reads "0 days". */
function daysSince(value: string | null | undefined): number {
	const date = parseDueDate(value)
	return date ? Math.max(1, Math.floor((now.getTime() - date.getTime()) / DAY)) : 0
}

const taskLists = computed(() => {
	const overdue = open.value
		.filter(task => {
			const due = parseDueDate(task.due_date)
			return due !== null && due < now
		})
		.sort((a, b) => parseDueDate(a.due_date)!.getTime() - parseDueDate(b.due_date)!.getTime())
		.slice(0, 10)
	const oldest = [...open.value]
		.filter(task => parseDueDate(task.created) !== null)
		.sort((a, b) => parseDueDate(a.created)!.getTime() - parseDueDate(b.created)!.getTime())
		.slice(0, 10)
	const untouched = [...open.value]
		.filter(task => parseDueDate(task.updated) !== null)
		.sort((a, b) => parseDueDate(a.updated)!.getTime() - parseDueDate(b.updated)!.getTime())
		.slice(0, 10)
	return [
		{key: 'overdue', title: t('task.stats.mostOverdue'), tasks: overdue,
			note: (task: TaskResponse) => t('task.stats.daysOverdue', {count: daysSince(task.due_date)}, daysSince(task.due_date))},
		{key: 'oldest', title: t('task.stats.oldest'), tasks: oldest,
			note: (task: TaskResponse) => t('task.stats.daysOld', {count: daysSince(task.created)}, daysSince(task.created))},
		{key: 'untouched', title: t('task.stats.untouched'), tasks: untouched,
			note: (task: TaskResponse) => t('task.stats.daysUntouched', {count: daysSince(task.updated)}, daysSince(task.updated))},
	]
})

watchEffect(() => setTitle(heading.value))
</script>

<style lang="scss" scoped>
.task-stats {
	// Categorical slots 1 and 2 of the validated chart palette, stepped per theme.
	--series-created: #2a78d6;
	--series-done: #eb6834;

	max-inline-size: 70rem;
	margin: 0 auto;
}

:global(.dark) .task-stats {
	--series-created: #3987e5;
	--series-done: #d95926;
}

.stats-header {
	margin-block-end: .75rem;
}

.stats-meta,
.stats-help,
.stats-task-note,
.stats-tile-note {
	color: var(--text-muted);
	font-size: .875rem;
}

.stats-filters {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 0 1.5rem;
	margin-block-end: 1rem;

	> :first-child {
		min-inline-size: 16rem;
	}
}

.stats-tiles {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
	gap: .75rem;
	margin-block-end: 1.5rem;
}

.stats-tile {
	display: flex;
	flex-direction: column;
	gap: .15rem;
	padding: .75rem 1rem;
	border-radius: $radius;
	background: var(--white);
	box-shadow: var(--shadow-sm);
}

.stats-tile-label {
	font-size: .8rem;
	color: var(--text-muted);
}

.stats-tile-value {
	font-size: 1.75rem;
	font-weight: 700;
	line-height: 1.2;
	color: var(--text-strong);
	font-variant-numeric: tabular-nums;
}

.stats-tile.is-alert .stats-tile-value {
	color: var(--danger);
}

.flow-legend {
	display: flex;
	gap: 1rem;
	font-size: .875rem;
	margin-block: .5rem;

	span {
		display: inline-flex;
		align-items: center;
		gap: .35rem;
	}
}

.swatch {
	display: inline-block;
	inline-size: .75rem;
	block-size: .75rem;
	border-radius: 2px;

	&.is-created { background: var(--series-created); }
	&.is-done { background: var(--series-done); }
}

.flow-chart {
	display: grid;
	grid-auto-flow: column;
	grid-auto-columns: 1fr;
	gap: .25rem;
	block-size: 12rem;
	border-block-end: 1px solid var(--grey-300);
	padding-block-end: 1.5rem;
	position: relative;
}

.flow-week {
	display: flex;
	flex-direction: column;
	min-inline-size: 0;
	cursor: default;
	border-radius: 4px;

	&:hover {
		background: var(--grey-100);
	}
}

.flow-bars {
	flex: 1;
	display: flex;
	align-items: flex-end;
	justify-content: center;
	gap: 2px;
}

.flow-bar {
	inline-size: min(1rem, 40%);
	min-block-size: 1px;
	border-radius: 4px 4px 0 0;

	&.is-created { background: var(--series-created); }
	&.is-done { background: var(--series-done); }
}

.flow-label {
	position: relative;
	inset-block-start: 1.5rem;
	margin-block-start: -1.25rem;
	font-size: .7rem;
	color: var(--text-muted);
	text-align: center;
	white-space: nowrap;
}

// Narrow screens: label every other week so the dates don't overlap.
@media screen and (max-width: $tablet) {
	.flow-week:nth-child(even) .flow-label {
		visibility: hidden;
	}
}

.stats-table-toggle {
	margin-block-start: .75rem;
	font-size: .875rem;

	summary {
		cursor: pointer;
		color: var(--text-muted);
	}
}

.num {
	text-align: end !important;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
}

.stats-breakdowns {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
	gap: 0 1rem;
	align-items: start;

	&.is-wide {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 28rem), 1fr));
	}
}

.breakdown {
	inline-size: 100%;
	font-size: .875rem;
	border-collapse: collapse;
	table-layout: fixed;

	thead th:first-child { inline-size: 38%; }
	thead .num { inline-size: 4.25rem; }

	th,
	td {
		padding: .2rem .35rem;
		vertical-align: middle;
	}

	thead th {
		font-weight: 400;
		color: var(--text-muted);
		font-size: .75rem;
	}
}

.breakdown-name {
	font-weight: 400;
	text-align: start;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.breakdown-bar {
	display: block;
	block-size: .6rem;
	min-inline-size: 2px;
	border-radius: 0 4px 4px 0;
	background: var(--series-created);
}

.is-overdue {
	color: var(--danger);
	font-weight: 600;
}

.stats-task-list {
	margin: 0 0 0 1.25rem;
	font-size: .875rem;

	li {
		padding-block: .15rem;
	}
}

.stats-identifier {
	font-family: monospace;
	font-size: .85em;
	color: var(--text-muted);
	margin-inline-end: .35em;
}

.stats-task-note {
	margin-inline-start: .4rem;
	font-size: .8rem;
}
</style>
