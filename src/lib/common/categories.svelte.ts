// Machine categories: user-defined rules (tag / name prefix / contains / regex) that group machines
// and give them an icon + color. No backend: stored in this browser (localStorage "ui:categories").
import type { Component } from 'svelte';
import type { Node } from './types';
import { uiLoad, uiSave } from './ui';
import Box from '@lucide/svelte/icons/box';
import Laptop from '@lucide/svelte/icons/laptop';
import Server from '@lucide/svelte/icons/server';
import Router from '@lucide/svelte/icons/router';
import CreditCard from '@lucide/svelte/icons/credit-card';
import Smartphone from '@lucide/svelte/icons/smartphone';
import Monitor from '@lucide/svelte/icons/monitor';
import Cpu from '@lucide/svelte/icons/cpu';

export type MatchType = 'tag' | 'prefix' | 'contains' | 'regex';
export type Category = { id: string; name: string; match: MatchType; value: string; icon: string; color: string; enabled: boolean };

export const categoryIcons: Record<string, { label: string; icon: Component }> = {
	vmc: { label: 'VMC', icon: Box },
	laptop: { label: 'Laptop', icon: Laptop },
	server: { label: 'Server', icon: Server },
	router: { label: 'Router', icon: Router },
	pos: { label: 'POS', icon: CreditCard },
	phone: { label: 'Phone', icon: Smartphone },
	desktop: { label: 'Desktop', icon: Monitor },
	cpu: { label: 'Device', icon: Cpu },
};

// full class strings so Tailwind generates them
export const categoryColors: Record<string, { text: string; dot: string; soft: string }> = {
	gray: { text: 'text-muted-foreground', dot: 'bg-muted-foreground', soft: 'bg-muted' },
	red: { text: 'text-red-500', dot: 'bg-red-500', soft: 'bg-red-500/10' },
	orange: { text: 'text-orange-500', dot: 'bg-orange-500', soft: 'bg-orange-500/10' },
	amber: { text: 'text-amber-500', dot: 'bg-amber-500', soft: 'bg-amber-500/10' },
	green: { text: 'text-emerald-500', dot: 'bg-emerald-500', soft: 'bg-emerald-500/10' },
	sky: { text: 'text-sky-500', dot: 'bg-sky-500', soft: 'bg-sky-500/10' },
	blue: { text: 'text-blue-500', dot: 'bg-blue-500', soft: 'bg-blue-500/10' },
	violet: { text: 'text-violet-500', dot: 'bg-violet-500', soft: 'bg-violet-500/10' },
	pink: { text: 'text-pink-500', dot: 'bg-pink-500', soft: 'bg-pink-500/10' },
};

export const matchLabels: Record<MatchType, string> = { tag: 'Tag', prefix: 'Name starts with', contains: 'Name contains', regex: 'Name regex' };

export type GroupBy = 'none' | 'status' | 'category' | 'tag';
export type Density = 'comfortable' | 'compact';
const loaded = uiLoad('categories', { grouping: false, groupBy: '' as GroupBy | '', filterCategories: [] as string[], filterTags: [] as string[], list: [] as Category[], density: 'comfortable' as Density, pageSize: 100 });
// view settings live next to the rules: how to group, and which categories/tags to show (empty = all)
export const categories = $state({
	list: loaded.list,
	groupBy: (loaded.groupBy || (loaded.grouping ? 'category' : 'tag')) as GroupBy, // default: by tag; migrate old on/off switch
	filterCategories: loaded.filterCategories, // category ids, 'other' = uncategorized
	filterTags: loaded.filterTags, // tag names without "tag:"
	density: loaded.density, // compact = one-line chips / tight rows, for large fleets
	pageSize: loaded.pageSize, // machines per page, 0 = all
});
$effect.root(() => {
	$effect(() => uiSave('categories', $state.snapshot(categories)));
});

export const newCategory = (): Category => ({ id: crypto.randomUUID(), name: 'New category', match: 'prefix', value: '', icon: 'cpu', color: 'gray', enabled: true });

export function matches(c: Category, n: Node): boolean {
	const v = c.value.trim().toLowerCase();
	if (!v) return false;
	const name = n.givenName.toLowerCase();
	switch (c.match) {
		case 'tag': return n.tags.some((t) => t.replace(/^tag:/, '').toLowerCase() === v.replace(/^tag:/, ''));
		case 'prefix': return name.startsWith(v);
		case 'contains': return name.includes(v);
		case 'regex': try { return new RegExp(c.value, 'i').test(n.givenName); } catch { return false; }
	}
}

// first enabled category that matches (list order = priority)
export const categoryOf = (n: Node) => categories.list.find((c) => c.enabled && matches(c, n));

export const tagsOf = (n: Node) => [...new Set(n.tags.map((t) => t.replace(/^tag:/, '')))].sort();
export const filtersActive = () => categories.filterCategories.length > 0 || categories.filterTags.length > 0;

// "Filter by" categories/tags (status filter stays on the page tabs)
export function filterMachines(nodes: Node[]) {
	const { filterCategories: fc, filterTags: ft } = categories;
	return nodes.filter((n) => (!fc.length || fc.includes(categoryOf(n)?.id ?? 'other')) && (!ft.length || tagsOf(n).some((t) => ft.includes(t))));
}

export type MachineGroup = { key: string; title: string; category?: Category; dim?: boolean; nodes: Node[] };

// "Group by": sections in display order; empty ones dropped; inside a section online first (stable, keeps the sort)
export function groupMachines(nodes: Node[], by: GroupBy): MachineGroup[] {
	let groups: MachineGroup[];
	if (by === 'status') {
		groups = [
			{ key: 'online', title: 'Online', nodes: nodes.filter((n) => n.online) },
			{ key: 'offline', title: 'Offline', dim: true, nodes: nodes.filter((n) => !n.online) },
		];
	} else if (by === 'tag') {
		// a machine goes under its first tag (alphabetical); untagged last
		const map = new Map<string, Node[]>();
		for (const n of nodes) { const t = tagsOf(n)[0] ?? ''; map.set(t, [...(map.get(t) ?? []), n]); }
		groups = [...map.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b))).map((t) => ({ key: 'tag:' + t, title: t || 'No tag', nodes: map.get(t)! }));
	} else if (by === 'category') {
		const cats = categories.list.filter((c) => c.enabled);
		groups = [...cats.map((c) => ({ key: c.id, title: c.name, category: c, nodes: [] as Node[] })), { key: 'other', title: 'Other', nodes: [] as Node[] }];
		for (const n of nodes) (groups.find((g) => g.category && matches(g.category, n)) ?? groups.at(-1)!).nodes.push(n);
	} else {
		return [{ key: 'all', title: '', nodes }];
	}
	const onlineFirst = (l: Node[]) => [...l.filter((n) => n.online), ...l.filter((n) => !n.online)];
	return groups.filter((g) => g.nodes.length).map((g) => ({ ...g, nodes: by === 'status' ? g.nodes : onlineFirst(g.nodes) }));
}
