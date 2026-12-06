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

export const categories = $state(uiLoad('categories', { grouping: false, list: [] as Category[] }));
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

// machines split into enabled categories (in list order) + "Other"; empty groups dropped
export function groupMachines(nodes: Node[]) {
	const groups = categories.list.filter((c) => c.enabled).map((c) => ({ category: c as Category | undefined, nodes: [] as Node[] }));
	const other = { category: undefined as Category | undefined, nodes: [] as Node[] };
	for (const n of nodes) (groups.find((g) => g.category && matches(g.category, n)) ?? other).nodes.push(n);
	return [...groups, other].filter((g) => g.nodes.length);
}
