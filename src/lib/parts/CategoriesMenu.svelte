<script lang="ts">
	// toolbar ⋯: turn grouping on/off, toggle each category, open the editor
	import * as DropdownMenu from '$lib/components/ui/dropdown-menu/index.js';
	import { buttonVariants } from '$lib/components/ui/button/index.js';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Settings2 from '@lucide/svelte/icons/settings-2';
	import { categories, categoryIcons, categoryColors } from '$lib/common/categories.svelte';
	import CategoriesDialog from './CategoriesDialog.svelte';

	let editing = $state(false);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger class={buttonVariants({ variant: 'outline', size: 'icon' })} aria-label="Categories">
		<Ellipsis />
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-60">
		<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">Categories</DropdownMenu.Label>
		<DropdownMenu.CheckboxItem bind:checked={categories.grouping} disabled={!categories.list.length}>Group by category</DropdownMenu.CheckboxItem>
		{#if categories.list.length}
			<DropdownMenu.Separator />
			{#each categories.list as c (c.id)}
				{@const Icon = categoryIcons[c.icon]?.icon}
				<DropdownMenu.CheckboxItem bind:checked={c.enabled} closeOnSelect={false}>
					{#if Icon}<Icon class={categoryColors[c.color]?.text} />{/if}{c.name}
				</DropdownMenu.CheckboxItem>
			{/each}
		{/if}
		<DropdownMenu.Separator />
		<DropdownMenu.Item onSelect={() => (editing = true)}><Settings2 />Manage categories…</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>

<CategoriesDialog bind:open={editing} />
