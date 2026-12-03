<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const nav = [
		{ href: '/primer', label: 'Primer' },
		{ href: '/markets', label: 'Markets' },
		{ href: '/fraud', label: 'Fraud' },
		{ href: '/bankruptcy', label: 'Failure' },
		{ href: '/network', label: 'Networks' },
		{ href: '/review', label: 'Review' },
		{ href: '/paper', label: 'Paper' }
	] as const;

	let open = $state(false);
	const current = $derived(page.url.pathname);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#04060c" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header class="topbar">
	<div class="wide bar">
		<a class="brand" href={resolve('/')} aria-label="phifa home">
			<img src={favicon} alt="" width="26" height="26" />
			<span class="brand-name">phifa</span>
			<span class="brand-sub">topology of finance &amp; accounting</span>
		</a>
		<button class="menu ui" aria-expanded={open} aria-controls="site-nav" onclick={() => (open = !open)}>
			Menu
		</button>
		<nav id="site-nav" class:open aria-label="Main">
			{#each nav as item (item.href)}
				<a
					href={resolve(item.href)}
					aria-current={current.replace(/\/$/, '').endsWith(item.href) ? 'page' : undefined}
					onclick={() => (open = false)}>{item.label}</a
				>
			{/each}
			<a class="gh" href="https://github.com/eliaboutorabi/phifa" rel="external">GitHub</a>
		</nav>
	</div>
</header>

<main id="main">
	{@render children()}
</main>

<footer class="footer">
	<div class="wide foot">
		<p class="ui faint">
			phifa · persistent homology in finance &amp; accounting. All topology on these pages is computed
			in your browser by a small TypeScript engine checked against Ripser; heavier runs were precomputed
			in Python. Data: Yahoo Finance prices, Bao et al. (2020) AAER panel, UCI Taiwanese
			bankruptcy (CC BY 4.0), Elliptic Bitcoin transactions (Weber et al. 2019).
		</p>
		<p class="ui faint">
			Code and paper: <a href="https://github.com/eliaboutorabi/phifa">github.com/eliaboutorabi/phifa</a>
		</p>
	</div>
</footer>

<style>
	.skip {
		position: absolute;
		left: -999px;
	}
	.skip:focus {
		left: 1rem;
		top: 1rem;
		z-index: 100;
	}
	.topbar {
		position: sticky;
		top: 0;
		z-index: 50;
		height: var(--topbar-h);
		background: rgba(4, 6, 12, 0.78);
		backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--line-faint);
	}
	.bar {
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		background: none;
		color: var(--ink-bright);
	}
	.brand-name {
		font-family: var(--font-display);
		font-size: 1.1rem;
		letter-spacing: 0.12em;
	}
	.brand-sub {
		font-family: var(--font-elegant);
		font-style: italic;
		color: var(--ink-faint);
		font-size: 0.98rem;
	}
	nav {
		display: flex;
		gap: 0.2rem;
		font-family: var(--font-ui);
		font-size: 0.82rem;
	}
	nav a {
		background: none;
		color: var(--ink-dim);
		padding: 0.35rem 0.7rem;
		border-radius: 999px;
		letter-spacing: 0.03em;
	}
	nav a:hover {
		color: var(--gold-pale);
		background: var(--gold-soft);
	}
	nav a[aria-current='page'] {
		color: var(--gold-bright);
		background: var(--gold-soft);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	nav a.gh {
		color: var(--ink-faint);
	}
	.menu {
		display: none;
		background: var(--bg-3);
		color: var(--ink);
		border: 1px solid var(--line);
		border-radius: 999px;
		padding: 0.3rem 0.8rem;
	}
	main {
		min-height: calc(100vh - var(--topbar-h) - 8rem);
	}
	.footer {
		margin-top: 6rem;
		border-top: 1px solid var(--line-faint);
		padding: 2rem 0 3rem;
	}
	.foot p {
		max-width: 52rem;
		margin-bottom: 0.4rem;
	}
	@media (max-width: 860px) {
		.brand-sub {
			display: none;
		}
		.menu {
			display: block;
		}
		nav {
			display: none;
			position: absolute;
			top: var(--topbar-h);
			right: 1rem;
			flex-direction: column;
			background: var(--bg-2);
			border: 1px solid var(--line);
			border-radius: var(--radius-sm);
			padding: 0.5rem;
		}
		nav.open {
			display: flex;
		}
	}
</style>
