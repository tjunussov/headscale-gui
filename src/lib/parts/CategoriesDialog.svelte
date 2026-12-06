<script lang="ts">
	// Edit machine categories. Order = priority (a machine joins the first enabled match).
	import * as Dialog from '$lib/components/ui/dialog/index.js';
	import * as Select from '$lib/components/ui/select/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Switch } from '$lib/components/ui/switch/index.js';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash-2';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import { categories, categoryIcons, categoryColors, matchLabels, matches, newCategory, type MatchType } from '$lib/common/categories.svelte';
	import { App } from '$lib/States.svelte';

	let { open = $bindable(false) }: { open: boolean } = $props();
	const count = (i: number) => App.nodes.value.filter((n) => matches(categories.list[i], n)).length;
	const move = (i: number, d: number) => { const l = categories.list; [l[i], l[i + d]] = [l[i + d], l[i]]; };
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title>Machine categories</Dialog.Title>
			<Dialog.Description>Group machines by tag or name and give them an icon and color. A machine joins the first enabled category it matches. Saved in this browser.</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-2">
			{#each categories.list as c, i (c.id)}
				{@const Icon = categoryIcons[c.icon]?.icon}
				<div class="grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-lg border p-2 {c.enabled ? '' : 'opacity-60'}">
					<Switch bind:checked={c.enabled} aria-label="Enable {c.name}" />
					<div class="grid gap-2 sm:grid-cols-[1fr_10rem_1fr]">
						<Input bind:value={c.name} placeholder="Name" aria-label="Name" />
						<Select.Root type="single" value={c.match} onValueChange={(v) => (c.match = v as MatchType)}>
							<Select.Trigger class="w-full">{matchLabels[c.match]}</Select.Trigger>
							<Select.Content>{#each Object.entries(matchLabels) as [k, label] (k)}<Select.Item value={k} {label}>{label}</Select.Item>{/each}</Select.Content>
						</Select.Root>
						<Input bind:value={c.value} class="font-mono" placeholder={c.match === 'tag' ? 'tcn' : c.match === 'regex' ? '^vmc-\\d+' : 'vmc-'} aria-label="Pattern" />
						<div class="flex items-center gap-2 sm:col-span-3">
							<Select.Root type="single" bind:value={c.icon}>
								<Select.Trigger class="w-36">{#if Icon}<Icon class={categoryColors[c.color]?.text} />{/if}{categoryIcons[c.icon]?.label}</Select.Trigger>
								<Select.Content>
									{#each Object.entries(categoryIcons) as [k, ic] (k)}<Select.Item value={k} label={ic.label}><ic.icon />{ic.label}</Select.Item>{/each}
								</Select.Content>
							</Select.Root>
							<div class="flex flex-wrap gap-1" role="radiogroup" aria-label="Color">
								{#each Object.entries(categoryColors) as [k, col] (k)}
									<button
										role="radio"
										aria-checked={c.color === k}
										aria-label={k}
										class="size-5 rounded-full {col.dot} {c.color === k ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background' : ''}"
										onclick={() => (c.color = k)}
									></button>
								{/each}
							</div>
							<span class="ms-auto text-xs whitespace-nowrap text-muted-foreground">{count(i)} match{count(i) === 1 ? '' : 'es'}</span>
						</div>
					</div>
					<div class="flex flex-col gap-0.5">
						<Button variant="ghost" size="icon-xs" disabled={i === 0} onclick={() => move(i, -1)} aria-label="Move up"><ArrowUp /></Button>
						<Button variant="ghost" size="icon-xs" disabled={i === categories.list.length - 1} onclick={() => move(i, 1)} aria-label="Move down"><ArrowDown /></Button>
						<Button variant="ghost" size="icon-xs" class="text-destructive" onclick={() => categories.list.splice(i, 1)} aria-label="Delete {c.name}"><Trash /></Button>
					</div>
				</div>
			{:else}
				<p class="py-6 text-center text-sm text-muted-foreground">No categories yet. Example: "VMC", name starts with <span class="font-mono">vmc-</span>.</p>
			{/each}
		</div>

		<Dialog.Footer class="sm:justify-between">
			<Button variant="outline" onclick={() => categories.list.push(newCategory())}><Plus />Add category</Button>
			<Button onclick={() => (open = false)}>Done</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
