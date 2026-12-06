<script lang="ts">
	// toolbar …: Group by (None/Status/Category/Tag), Filter by (Status/Categories/Tags), manage categories
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Settings2 from '@lucide/svelte/icons/settings-2';
	import Rows3 from '@lucide/svelte/icons/rows-3';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import X from '@lucide/svelte/icons/x';
	import { categories, categoryIcons, categoryColors, filtersActive, tagsOf, type GroupBy } from '$lib/common/categories.svelte';
	import type { Direction, OnlineStatus } from '$lib/common/types';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import Rows4 from '@lucide/svelte/icons/rows-4';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import { App } from '$lib/States.svelte';
	import CategoriesDialog from './CategoriesDialog.svelte';

	// status/sort are the page's own state (shared with the tabs), bound in
	let { status = $bindable('all'), sort = $bindable('id'), direction = $bindable('up') }: { status?: OnlineStatus; sort?: string; direction?: Direction } = $props();
	const orderLabels: Record<string, string> = { id: 'ID', name: 'Name', ip: 'IP address', lastseen: 'Last seen', status: 'Status' };
	let editing = $state(false);
	const allTags = $derived([...new Set(App.nodes.value.flatMap(tagsOf))].sort());
	const groupLabels: Record<GroupBy, string> = { none: 'None', status: 'Status', category: 'Category', tag: 'Tag' };
	const toggle = (list: string[], v: string) => (list.includes(v) ? list.splice(list.indexOf(v), 1) : list.push(v));
	const active = $derived(categories.groupBy !== 'none' || filtersActive() || status !== 'all');
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger class="{buttonVariants({ variant: 'outline', size: 'icon' })} relative" aria-label="Group and filter">
		<Ellipsis />
		{#if active}<span class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-emerald-500"></span>{/if}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-56">
		<DropdownMenu.Sub>
			<DropdownMenu.SubTrigger><ArrowUpDown />Order by <span class="ms-auto text-xs text-muted-foreground">{orderLabels[sort] ?? sort}</span></DropdownMenu.SubTrigger>
			<DropdownMenu.SubContent class="w-44">
				<DropdownMenu.RadioGroup bind:value={sort}>
					{#each Object.entries(orderLabels) as [k, label] (k)}<DropdownMenu.RadioItem value={k} closeOnSelect={false}>{label}</DropdownMenu.RadioItem>{/each}
				</DropdownMenu.RadioGroup>
				<DropdownMenu.Separator />
				<DropdownMenu.RadioGroup bind:value={direction}>
					<DropdownMenu.RadioItem value="up" closeOnSelect={false}>Ascending</DropdownMenu.RadioItem>
					<DropdownMenu.RadioItem value="down" closeOnSelect={false}>Descending</DropdownMenu.RadioItem>
				</DropdownMenu.RadioGroup>
			</DropdownMenu.SubContent>
		</DropdownMenu.Sub>

		<DropdownMenu.Sub>
			<DropdownMenu.SubTrigger><Rows3 />Group by <span class="ms-auto text-xs text-muted-foreground">{groupLabels[categories.groupBy]}</span></DropdownMenu.SubTrigger>
			<DropdownMenu.SubContent class="w-44">
				<DropdownMenu.RadioGroup bind:value={categories.groupBy}>
					{#each Object.entries(groupLabels) as [k, label] (k)}
						<DropdownMenu.RadioItem value={k} disabled={k === 'category' && !categories.list.some((c) => c.enabled)}>{label}</DropdownMenu.RadioItem>
					{/each}
				</DropdownMenu.RadioGroup>
			</DropdownMenu.SubContent>
		</DropdownMenu.Sub>

		<DropdownMenu.Sub>
			<DropdownMenu.SubTrigger><ListFilter />Filter by</DropdownMenu.SubTrigger>
			<DropdownMenu.SubContent class="max-h-[70svh] w-56 overflow-y-auto">
				<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">Status</DropdownMenu.Label>
				<DropdownMenu.RadioGroup bind:value={status}>
					<DropdownMenu.RadioItem value="all" closeOnSelect={false}>All</DropdownMenu.RadioItem>
					<DropdownMenu.RadioItem value="online" closeOnSelect={false}>Online</DropdownMenu.RadioItem>
					<DropdownMenu.RadioItem value="offline" closeOnSelect={false}>Offline</DropdownMenu.RadioItem>
				</DropdownMenu.RadioGroup>
				{#if categories.list.length}
					<DropdownMenu.Separator />
					<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">Categories</DropdownMenu.Label>
					{#each categories.list.filter((c) => c.enabled) as c (c.id)}
						{@const Icon = categoryIcons[c.icon]?.icon}
						<DropdownMenu.CheckboxItem checked={categories.filterCategories.includes(c.id)} onCheckedChange={() => toggle(categories.filterCategories, c.id)} closeOnSelect={false}>
							{#if Icon}<Icon class={categoryColors[c.color]?.text} />{/if}{c.name}
						</DropdownMenu.CheckboxItem>
					{/each}
					<DropdownMenu.CheckboxItem checked={categories.filterCategories.includes('other')} onCheckedChange={() => toggle(categories.filterCategories, 'other')} closeOnSelect={false}>Other</DropdownMenu.CheckboxItem>
				{/if}
				{#if allTags.length}
					<DropdownMenu.Separator />
					<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">Tags</DropdownMenu.Label>
					{#each allTags as t (t)}
						<DropdownMenu.CheckboxItem checked={categories.filterTags.includes(t)} onCheckedChange={() => toggle(categories.filterTags, t)} closeOnSelect={false}>{t}</DropdownMenu.CheckboxItem>
					{/each}
				{/if}
				{#if filtersActive() || status !== 'all'}
					<DropdownMenu.Separator />
					<DropdownMenu.Item onSelect={() => { categories.filterCategories.length = 0; categories.filterTags.length = 0; status = 'all'; }}><X />Clear filters</DropdownMenu.Item>
				{/if}
			</DropdownMenu.SubContent>
		</DropdownMenu.Sub>

		<DropdownMenu.Separator />
		<DropdownMenu.Sub>
			<DropdownMenu.SubTrigger><Rows4 />Density <span class="ms-auto text-xs text-muted-foreground capitalize">{categories.density}</span></DropdownMenu.SubTrigger>
			<DropdownMenu.SubContent class="w-44">
				<DropdownMenu.RadioGroup bind:value={categories.density}>
					<DropdownMenu.RadioItem value="comfortable" closeOnSelect={false}>Comfortable</DropdownMenu.RadioItem>
					<DropdownMenu.RadioItem value="compact" closeOnSelect={false}>Compact</DropdownMenu.RadioItem>
				</DropdownMenu.RadioGroup>
			</DropdownMenu.SubContent>
		</DropdownMenu.Sub>
		<DropdownMenu.Sub>
			<DropdownMenu.SubTrigger><BookOpen />Per page <span class="ms-auto text-xs text-muted-foreground">{categories.pageSize || 'All'}</span></DropdownMenu.SubTrigger>
			<DropdownMenu.SubContent class="w-36">
				<DropdownMenu.RadioGroup value={String(categories.pageSize)} onValueChange={(v) => (categories.pageSize = +v)}>
					{#each [25, 50, 100, 200, 0] as n (n)}<DropdownMenu.RadioItem value={String(n)} closeOnSelect={false}>{n || 'All'}</DropdownMenu.RadioItem>{/each}
				</DropdownMenu.RadioGroup>
			</DropdownMenu.SubContent>
		</DropdownMenu.Sub>

		<DropdownMenu.Separator />
		<DropdownMenu.Item onSelect={() => (editing = true)}><Settings2 />Manage categories…</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>

<CategoriesDialog bind:open={editing} />
