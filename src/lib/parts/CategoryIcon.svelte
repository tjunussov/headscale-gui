<script lang="ts">
	// icon of the machine's category (first matching enabled rule), in the category color
	import { categoryOf, categoryIcons, categoryColors } from '$lib/common/categories.svelte';
	import type { Node } from '$lib/common/types';

	let { node, class: cls = 'size-4' }: { node: Node; class?: string } = $props();
	const cat = $derived(categoryOf(node));
	const Icon = $derived(cat ? categoryIcons[cat.icon]?.icon : undefined);
</script>

{#if cat && Icon}<span title={cat.name} class="inline-flex shrink-0 {categoryColors[cat.color]?.text}"><Icon class={cls} /></span>{/if}
