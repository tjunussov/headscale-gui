<script lang="ts">
	import Page from '$lib/page/Page.svelte';
	import PageHeader from '$lib/page/PageHeader.svelte';
	import SortFilterBar from '$lib/parts/SortFilterBar.svelte';
	import CardListPage from '$lib/cards/CardListPage.svelte';
	import CardListItem from '$lib/cards/CardListItem.svelte';
	import AddDeviceDialog from '$lib/cards/node/AddDeviceDialog.svelte';
	import NodeInfo from '$lib/cards/node/NodeInfo.svelte';
	import OnlineNodeIndicator from '$lib/parts/OnlineNodeIndicator.svelte';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Table from '$lib/components/ui/table/index.js';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Download from '@lucide/svelte/icons/download';
	import { Button } from '$lib/components/ui/button/index.js';
	import MachineMenu from '$lib/parts/MachineMenu.svelte';
	import MachineIp from '$lib/parts/MachineIp.svelte';
	import CategoriesMenu from '$lib/parts/CategoriesMenu.svelte';
	import CategoryIcon from '$lib/parts/CategoryIcon.svelte';
	import { categories, categoryIcons, categoryColors, groupMachines, filterMachines } from '$lib/common/categories.svelte';
	import StatusDot from '$lib/parts/StatusDot.svelte';
	import Tag from '@lucide/svelte/icons/tag';
	import { getSortedFilteredNodes, onlineCounts, lastSeenText, machinePills, machineHref, copyToClipboard } from '$lib/common/funcs';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { uiLoad, uiSave } from '$lib/common/ui';
	import { base } from '$app/paths';
	import type { Direction, Node, OnlineStatus } from '$lib/common/types';
	import { App } from '$lib/States.svelte';

	// ?add[=tab] opens Add machine (e.g. old /deploy/ links → ?add=advanced)
	let showCreate = $state(page.url.searchParams.has("add"));
	const saved = uiLoad('nodes', { addTab: 'download', sortMethod: 'ip', sortDirection: 'up' as Direction, filterOnlineStatus: 'all' as OnlineStatus, filterString: '' });
	let addTab = $state(page.url.searchParams.get("add") || saved.addTab);
	let sortMethod = $state(saved.sortMethod);
	let sortDirection = $state<Direction>(saved.sortDirection);
	let filterOnlineStatus = $state<OnlineStatus>(saved.filterOnlineStatus);
	let filterString = $state(saved.filterString);
	$effect(() => uiSave('nodes', { addTab, sortMethod, sortDirection, filterOnlineStatus, filterString }));

	const nodes = $derived(getSortedFilteredNodes(App.nodes.value, filterString, sortMethod, sortDirection, filterOnlineStatus));
	// sections per category when grouping is on and at least one category is enabled
	// ⋯ menu: Filter by categories/tags, then Group by sections
	const shown = $derived(filterMachines(nodes));
	const compact = $derived(categories.density === 'compact');
	const v4 = (n: Node) => n.ipAddresses.find((s) => !s.includes(':')) ?? '';

	// pagination over the grouped order: sections stay in order, only the current slice renders
	let pageNo = $state(1);
	const size = $derived(categories.pageSize || shown.length || 1);
	const pages = $derived(Math.max(1, Math.ceil(shown.length / size)));
	const cur = $derived(Math.min(pageNo, pages));
	const from = $derived((cur - 1) * size);
	const to = $derived(Math.min(from + size, shown.length));
	// back to page 1 whenever search, filters, sort, grouping or page size change
	$effect(() => {
		void [filterString, filterOnlineStatus, sortMethod, sortDirection, categories.groupBy, categories.filterCategories.length, categories.filterTags.length, categories.pageSize];
		pageNo = 1;
	});
	const groups = $derived.by(() => {
		const out: (ReturnType<typeof groupMachines>[number] & { total: number; online: number })[] = [];
		let i = 0;
		for (const g of groupMachines(shown, categories.groupBy)) {
			const s = Math.max(from - i, 0), e = Math.min(to - i, g.nodes.length);
			if (e > s) out.push({ ...g, nodes: g.nodes.slice(s, e), total: g.nodes.length, online: g.nodes.filter((n) => n.online).length });
			i += g.nodes.length;
		}
		return out;
	});
	const tags = (n: Node) => [...new Set(n.tags ?? [])].map((t) => t.replace('tag:', ''));
	// machine opens its own page (Tailscale-style), e.g. /nodes/100.64.0.6/
	const open = (n: Node) => goto(base + machineHref(n));
	const pills = machinePills;
	function exportCsv() {
		const q = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
		const rows = shown.map((n) => [n.id, n.givenName, n.name, n.user.name, n.ipAddresses.join(' '), n.online ? 'online' : 'offline', n.online ? '' : n.lastSeen, tags(n).join(' '), n.availableRoutes.join(' '), n.approvedRoutes.join(' '), n.createdAt]);
		const csv = [['id', 'name', 'hostname', 'user', 'addresses', 'status', 'last_seen', 'tags', 'advertised_routes', 'approved_routes', 'created'], ...rows].map((r) => r.map(q).join(',')).join('\n');
		const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'machines.csv' });
		a.click();
		URL.revokeObjectURL(a.href);
	}
	// table headers share the SortFilterBar state: click = sort by column, click again = flip direction
	const sortBy = (key: string) => (sortMethod === key ? (sortDirection = sortDirection === 'up' ? 'down' : 'up') : ((sortMethod = key), (sortDirection = 'up')));
</script>


{#snippet pillRow(node: Node, small = false)}
	{#each pills(node) as p (p.label)}<Badge variant="outline" title={p.title} class="{small ? 'h-5 px-1.5 text-[11px]' : ''} {p.pending ? 'border-dashed text-muted-foreground' : ''}">{p.label}</Badge>{/each}
	{#each tags(node) as t}<Badge variant="secondary" class={small ? 'h-5 px-1.5 text-[11px]' : ''}>{t}</Badge>{/each}
{/snippet}

{#snippet head(label: string, key: string, cls = '')}
	<Table.Head class={cls}>
		<button class="inline-flex items-center gap-1 hover:text-foreground" onclick={() => sortBy(key)}>
			{label}
			{#if sortMethod === key}{#if sortDirection === 'up'}<ArrowUp class="size-3.5" />{:else}<ArrowDown class="size-3.5" />{/if}{/if}
		</button>
	</Table.Head>
{/snippet}

<Page>
	<PageHeader title="Machines" layout={App.layoutNode} layouts={['tile', 'list', 'table']} bind:show={showCreate} buttonText="Add machine" bind:filterString searchPlaceholder="Search name, owner, tag, IP… (regex)">
		{#snippet button()}<AddDeviceDialog bind:open={showCreate} bind:tab={addTab} />{/snippet}
		{#snippet tools()}<Button variant="outline" size="icon" onclick={exportCsv} aria-label="Export CSV" title="Export shown machines as CSV"><Download /></Button><CategoriesMenu bind:status={filterOnlineStatus} bind:sort={sortMethod} bind:direction={sortDirection} />{/snippet}
		<SortFilterBar bind:sortMethod bind:sortDirection bind:filterOnlineStatus sorts={['ID', 'Name', 'Last Seen']} counts={onlineCounts(App.nodes.value, (n) => n.online)} />
	</PageHeader>

	<!-- wrapper keeps the snippet local (inside <Page> directly it would become a Page prop); contents = no extra box -->
	<div class="contents">
	<!-- the three views, for any list of machines (whole page or one category group) -->
	{#snippet machines(nodes: Node[])}
	{#if App.layoutNode.value === 'list'}
		<CardListPage>
			{#each nodes as node (node.id)}
				<!-- offline dimmed like tiles; full opacity when hovered or expanded -->
				<CardListItem id={node.id} label={node.givenName} class="{node.online ? '' : 'opacity-50 transition-opacity hover:opacity-100 data-[state=open]:opacity-100'} {compact ? '[&_[data-slot=accordion-trigger]]:py-1.5 text-sm' : ''}">
					{#snippet lead()}<OnlineNodeIndicator {node} /><CategoryIcon {node} class="size-4" />{/snippet}
					<NodeInfo {node} />
				</CardListItem>
			{/each}
		</CardListPage>
	{:else if App.layoutNode.value === 'tile' && compact}
		<!-- compact: one-line chips (dot · icon · name · IP), 4–6 per row depending on width; details on hover, click opens the machine page -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-1.5">
			{#each nodes as node (node.id)}
				<div
					role="button"
					tabindex={0}
					onclick={() => open(node)}
					onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && open(node)}
					title="{node.givenName} · {v4(node)} · {node.user.name}{tags(node).length ? ' · ' + tags(node).join(', ') : ''}{node.online ? '' : ' · last seen ' + lastSeenText(node)}"
					class="flex h-9 cursor-pointer items-center gap-2 rounded-md border bg-card px-2.5 text-sm transition hover:border-foreground/25 {node.online ? '' : 'opacity-50 hover:opacity-100 focus-visible:opacity-100'}"
				>
					<StatusDot online={node.online} />
					<CategoryIcon {node} class="size-3.5" />
					<span class="min-w-0 flex-1 truncate font-medium">{node.givenName}</span>
					<!-- IP copies on click (doesn't open the machine page) -->
					<button class="shrink-0 rounded font-mono text-xs text-muted-foreground hover:text-foreground hover:underline" title="Copy IP address" onclick={(e) => { e.stopPropagation(); copyToClipboard(v4(node), 'Copied ' + v4(node)); }}>{v4(node)}</button>
				</div>
			{:else}
				<p class="col-span-full py-12 text-center text-sm text-muted-foreground">No machines.</p>
			{/each}
		</div>
	{:else if App.layoutNode.value === 'tile'}
		<!-- as many ≥240px columns as fit: 4 at ~1100px content, 5+ on wider screens -->
		<div class="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
			{#each nodes as node (node.id)}
				<!-- compact tile; offline nodes dimmed (full opacity on hover/focus) -->
				<Card.Root
					class="cursor-pointer gap-3 [--card-spacing:--spacing(3.5)] transition hover:border-foreground/25 {node.online ? '' : 'opacity-50 hover:opacity-100 focus-visible:opacity-100'}"
					role="button"
					tabindex={0}
					onclick={() => open(node)}
					onkeydown={(e: KeyboardEvent) => e.key === 'Enter' && open(node)}
				>
					<Card.Header class="gap-0.5">
						<Card.Title class="flex min-w-0 items-center gap-0.5">
							<!-- ⋮ = actions menu; its header shows id, owner, created -->
							<MachineMenu {node} class="-ml-1" />
							<CategoryIcon {node} class="me-1 size-4" />
							<span class="truncate">{node.givenName}</span>
						</Card.Title>
						<Card.Action class="flex flex-col items-end gap-0.5">
							<OnlineNodeIndicator {node} label />
							{#if !node.online}<span class="text-[11px] text-muted-foreground">{lastSeenText(node)}</span>{/if}
						</Card.Action>
					</Card.Header>
					<!-- bottom row: big copyable IP left; routes + tags right -->
					<Card.Content class="mt-auto flex flex-row items-end justify-between gap-3">
						<MachineIp {node} class="text-base font-semibold tracking-tight text-foreground" />
						<div class="flex flex-wrap items-center justify-end gap-1">{@render pillRow(node, true)}</div>
					</Card.Content>
				</Card.Root>
			{:else}
				<p class="col-span-full py-12 text-center text-sm text-muted-foreground">No machines.</p>
			{/each}
		</div>
	{:else}
		<div class="overflow-hidden rounded-lg border">
			<Table.Root>
				<Table.Header class="bg-muted/50">
					<Table.Row>
						{@render head('Machine', 'name')}
						<Table.Head>Addresses</Table.Head>
						{@render head('Last Seen', 'lastseen', 'hidden md:table-cell')}
						<Table.Head class="w-10"></Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					<!-- Tailscale layout: name / owner / pills · address ▾ · status + last seen · ⋮ -->
					{#each nodes as node (node.id)}
						<Table.Row class="cursor-pointer {node.online ? '' : 'opacity-50 hover:opacity-100'}" onclick={() => open(node)}>
							{#if compact}
								<!-- compact: everything on one ~32px line -->
								<Table.Cell class="py-1">
									<div class="flex min-w-0 items-center gap-1.5">
										<CategoryIcon {node} class="size-3.5" /><span class="font-medium text-foreground">{node.givenName}</span>
										<span class="truncate text-xs text-muted-foreground">{node.user.name}</span>
										{#if pills(node).length || tags(node).length}<span class="flex gap-1">{@render pillRow(node, true)}</span>{/if}
									</div>
								</Table.Cell>
								<Table.Cell class="py-1"><MachineIp {node} class="text-xs" /></Table.Cell>
								<Table.Cell class="hidden py-1 text-xs md:table-cell">
									<span class="inline-flex items-center gap-2"><OnlineNodeIndicator {node} />{node.online ? 'Connected' : lastSeenText(node)}</span>
								</Table.Cell>
								<Table.Cell class="py-1"><MachineMenu {node} /></Table.Cell>
							{:else}
							<Table.Cell class="py-2.5">
								<div class="flex items-center gap-1.5 font-medium text-foreground"><CategoryIcon {node} class="size-3.5" />{node.givenName}</div>
								<div class="text-xs text-muted-foreground">{node.user.name}{node.name !== node.givenName ? ` · ${node.name}` : ''}</div>
								{#if pills(node).length || tags(node).length}<div class="mt-1 flex flex-wrap gap-1">{@render pillRow(node, true)}</div>{/if}
							</Table.Cell>
							<Table.Cell class="py-2.5 align-top"><MachineIp {node} class="text-sm" /></Table.Cell>
							<Table.Cell class="hidden py-2.5 align-top md:table-cell">
								<span class="inline-flex items-center gap-2"><OnlineNodeIndicator {node} />{node.online ? 'Connected' : lastSeenText(node)}</span>
							</Table.Cell>
							<Table.Cell class="py-2.5 align-top"><MachineMenu {node} /></Table.Cell>
							{/if}
						</Table.Row>
					{:else}
						<Table.Row><Table.Cell colspan={4} class="h-24 text-center text-muted-foreground">No machines.</Table.Cell></Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</div>
	{/if}
	{/snippet}

	{#if categories.groupBy !== 'none'}
		{#each groups as g (g.key)}
			{@const Icon = g.category ? categoryIcons[g.category.icon]?.icon : undefined}
			<section class="grid gap-3">
				<h2 class="flex items-center gap-2 text-sm font-semibold">
					{#if Icon}<span class="rounded-md p-1 {categoryColors[g.category!.color]?.soft} {categoryColors[g.category!.color]?.text}"><Icon class="size-4" /></span>
					{:else if categories.groupBy === 'status'}<StatusDot online={g.key === 'online'} />
					{:else if categories.groupBy === 'tag'}<Tag class="size-4 text-muted-foreground" />{/if}
					{g.title}
					<span class="font-normal text-muted-foreground">{g.total}{categories.groupBy === 'status' ? '' : ` · ${g.online} online`}{g.nodes.length < g.total ? ` · showing ${g.nodes.length}` : ''}</span>
				</h2>
				{@render machines(g.nodes)}
			</section>
		{:else}
			<p class="py-12 text-center text-sm text-muted-foreground">No machines match the filters.</p>
		{/each}
	{:else}
		{@render machines(groups[0]?.nodes ?? [])}
	{/if}

	{#if pages > 1}
		<!-- pager: windowed page numbers around the current page -->
		{@const nums = [...new Set([1, cur - 1, cur, cur + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)}
		<nav class="flex flex-wrap items-center justify-between gap-3 text-sm" aria-label="Pages">
			<span class="text-muted-foreground tabular-nums">{from + 1}–{to} of {shown.length}</span>
			<div class="flex items-center gap-1">
				<Button variant="outline" size="sm" disabled={cur === 1} onclick={() => (pageNo = cur - 1)}>Previous</Button>
				{#each nums as n, i (n)}
					{#if i && n - nums[i - 1] > 1}<span class="px-1 text-muted-foreground">…</span>{/if}
					<Button variant={n === cur ? 'secondary' : 'ghost'} size="sm" class="tabular-nums" aria-current={n === cur ? 'page' : undefined} onclick={() => (pageNo = n)}>{n}</Button>
				{/each}
				<Button variant="outline" size="sm" disabled={cur === pages} onclick={() => (pageNo = cur + 1)}>Next</Button>
			</div>
		</nav>
	{/if}
	</div>
</Page>
