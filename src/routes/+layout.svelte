<script lang="ts">
	import './layout.css';
	import { onMount, flushSync } from 'svelte';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Icon from '#lib/components/Icon.svelte';
	import { theme } from '#lib/theme.svelte.js';
	import {
		SunIcon,
		MoonIcon,
		GithubIcon,
		MenuIcon,
		CloseIcon,
		ChevronDownIcon,
		TutorialIcon,
		PlaygroundIcon,
		MarketsIcon,
		FraudIcon,
		FailureIcon,
		NetworkIcon,
		LaunderingIcon,
		ReviewIcon,
		PaperIcon,
		StudiesIcon
	} from '#lib/icons.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const studies = [
		{
			href: '/markets',
			label: 'Markets',
			n: 'Study 1',
			icon: MarketsIcon,
			d: 'Is there a topological crash signal?'
		},
		{
			href: '/fraud',
			label: 'Accounting fraud',
			n: 'Study 2',
			icon: FraudIcon,
			d: 'Where do misstatements live?'
		},
		{
			href: '/bankruptcy',
			label: 'Corporate failure',
			n: 'Study 3',
			icon: FailureIcon,
			d: 'The shape of corporate failure'
		},
		{
			href: '/network',
			label: 'Payment networks',
			n: 'Study 4',
			icon: NetworkIcon,
			d: 'Topology of a transaction graph'
		},
		{
			href: '/laundering',
			label: 'Laundering rings',
			n: 'Study 5',
			icon: LaunderingIcon,
			d: 'Money that comes back'
		}
	] as const;

	let open = $state(false);
	let studiesOpen = $state(false);
	const current = $derived(page.url.pathname.replace(/\/$/, ''));
	const isAt = (href: string) => current.endsWith(href) || current.includes(href + '/');
	const inStudies = $derived(studies.some((s) => isAt(s.href)));

	onMount(() => {
		theme.init();
		const close = (e: MouseEvent) => {
			if (!(e.target as HTMLElement).closest('.studies')) studiesOpen = false;
		};
		const esc = (e: KeyboardEvent) => {
			if (e.key === 'Escape') ((studiesOpen = false), (open = false));
		};
		document.addEventListener('click', close);
		document.addEventListener('keydown', esc);
		return () => {
			document.removeEventListener('click', close);
			document.removeEventListener('keydown', esc);
		};
	});
	$effect(() => {
		void current;
		open = false;
		studiesOpen = false;
	});

	// day and night cross-fade (where the browser supports view transitions); canvases are
	// redrawn inside the update, so they fade with everything else
	function switchTheme() {
		const doc = document as Document & {
			startViewTransition?: (cb: () => void) => { finished: Promise<void> };
		};
		const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!doc.startViewTransition || still) return theme.toggle();
		document.documentElement.classList.add('theme-fade');
		const vt = doc.startViewTransition(() => flushSync(() => theme.toggle()));
		void vt.finished.finally(() => document.documentElement.classList.remove('theme-fade'));
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content={theme.current === 'day' ? '#fbf9f4' : '#04060c'} />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header class="topbar">
	<div class="wide bar">
		<a class="brand" href={resolve('/')} aria-label="phifa home">
			<img src={favicon} alt="" width="28" height="28" />
			<span class="brand-text">
				<span class="brand-name">phifa</span>
				<span class="brand-sub">topology of finance &amp; accounting</span>
			</span>
		</a>

		<nav id="site-nav" class:open aria-label="Main">
			<a href={resolve('/tutorial')} aria-current={isAt('/tutorial') ? 'page' : undefined}>
				<Icon icon={TutorialIcon} size={17} />Tutorial
			</a>
			<a href={resolve('/primer')} aria-current={isAt('/primer') ? 'page' : undefined}>
				<Icon icon={PlaygroundIcon} size={17} />Playground
			</a>
			<div class="studies">
				<button
					class="nav-btn"
					class:here={inStudies}
					aria-expanded={studiesOpen}
					aria-controls="studies-menu"
					onclick={() => (studiesOpen = !studiesOpen)}
				>
					<Icon icon={StudiesIcon} size={17} />Studies<Icon
						icon={ChevronDownIcon}
						size={14}
						class="chev"
					/>
				</button>
				<div id="studies-menu" class="menu-pop panel" class:show={studiesOpen}>
					{#each studies as s (s.href)}
						<a href={resolve(s.href)} aria-current={isAt(s.href) ? 'page' : undefined}>
							<span class="mi"><Icon icon={s.icon} size={18} /></span>
							<span class="mt">
								<span class="mn">{s.n} · {s.label}</span>
								<span class="md">{s.d}</span>
							</span>
						</a>
					{/each}
				</div>
			</div>
			<a href={resolve('/review')} aria-current={isAt('/review') ? 'page' : undefined}>
				<Icon icon={ReviewIcon} size={17} />Review
			</a>
			<a href={resolve('/paper')} aria-current={isAt('/paper') ? 'page' : undefined}>
				<Icon icon={PaperIcon} size={17} />Paper
			</a>
		</nav>

		<div class="tools">
			<a
				class="icon-btn"
				href="https://github.com/eliaboutorabi/phifa"
				rel="external"
				aria-label="Source code on GitHub"
				title="Source code on GitHub"
			>
				<Icon icon={GithubIcon} size={18} />
			</a>
			<button
				class="icon-btn"
				onclick={switchTheme}
				aria-label={theme.current === 'day' ? 'Switch to night mode' : 'Switch to day mode'}
				title={theme.current === 'day' ? 'Night mode' : 'Day mode'}
			>
				<Icon icon={theme.current === 'day' ? MoonIcon : SunIcon} size={18} />
			</button>
			<button
				class="icon-btn menu"
				aria-expanded={open}
				aria-controls="site-nav"
				aria-label="Menu"
				onclick={() => (open = !open)}
			>
				<Icon icon={open ? CloseIcon : MenuIcon} size={18} />
			</button>
		</div>
	</div>
</header>

<main id="main">
	{@render children()}
</main>

<footer class="footer">
	<div class="wide foot">
		<div class="f-about">
			<a class="brand small" href={resolve('/')}>
				<img src={favicon} alt="" width="22" height="22" />
				<span class="brand-name">phifa</span>
			</a>
			<p class="ui faint">
				A critical review of topological data analysis in finance and accounting, five
				null-calibrated studies, and a persistence engine that runs in your browser. Every number on
				these pages is produced by the scripts in the repository.
			</p>
		</div>
		<div class="f-col ui">
			<p class="f-head">Learn</p>
			<a href={resolve('/tutorial')}>Tutorial</a>
			<a href={resolve('/primer')}>Playground</a>
			<a href={resolve('/review')}>Literature review</a>
			<a href={resolve('/paper')}>Paper and methods note</a>
			<a href="{resolve('/')}#video">Video</a>
		</div>
		<div class="f-col ui">
			<p class="f-head">Studies</p>
			{#each studies as s (s.href)}<a href={resolve(s.href)}>{s.n}: {s.label}</a>{/each}
		</div>
		<div class="f-col ui">
			<p class="f-head">Data</p>
			<span class="faint">Yahoo Finance prices</span>
			<span class="faint">AAER panel of Bao et al. (2020)</span>
			<span class="faint">UCI Taiwanese bankruptcy (CC BY 4.0)</span>
			<span class="faint">Elliptic transactions (Weber et al. 2019)</span>
			<span class="faint">TransXion (Chen et al. 2026)</span>
			<span class="faint">IBM AMLworld (Altman et al. 2023)</span>
		</div>
	</div>
	<div class="wide foot-base ui faint">
		<span>
			All topology on these pages is computed in your browser by a TypeScript engine checked against
			Ripser.
		</span>
		<a href="https://github.com/eliaboutorabi/phifa" class="gh">
			<Icon icon={GithubIcon} size={15} /> eliaboutorabi/phifa
		</a>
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
		background: var(--topbar-bg);
		backdrop-filter: blur(14px) saturate(1.2);
		border-bottom: 1px solid var(--line-faint);
	}
	.bar {
		height: 100%;
		display: flex;
		align-items: center;
		gap: 1.2rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		background: none;
		color: var(--ink-bright);
		margin-right: auto;
	}
	.brand-text {
		display: grid;
		line-height: 1.05;
	}
	.brand-name {
		font-family: var(--font-display);
		font-size: 1.12rem;
		letter-spacing: 0.14em;
		color: var(--ink-bright);
	}
	.brand-sub {
		font-family: var(--font-elegant);
		font-style: italic;
		color: var(--ink-faint);
		font-size: 0.9rem;
	}
	nav {
		display: flex;
		align-items: center;
		gap: 0.15rem;
		font-family: var(--font-ui);
		font-size: 0.83rem;
	}
	nav > a,
	.nav-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		background: none;
		border: 0;
		color: var(--ink-dim);
		padding: 0.4rem 0.7rem;
		border-radius: 999px;
		letter-spacing: 0.01em;
		font: inherit;
		cursor: pointer;
	}
	nav > a:hover,
	.nav-btn:hover {
		color: var(--gold-bright);
		background: var(--gold-soft);
	}
	nav > a[aria-current='page'],
	.nav-btn.here {
		color: var(--gold-bright);
		background: var(--gold-soft);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.nav-btn :global(.chev) {
		transition: transform 0.2s var(--ease);
		opacity: 0.7;
	}
	.nav-btn[aria-expanded='true'] :global(.chev) {
		transform: rotate(180deg);
	}
	.studies {
		position: relative;
	}
	.menu-pop {
		position: absolute;
		top: calc(100% + 0.6rem);
		left: 50%;
		transform: translate(-50%, -4px);
		width: 21rem;
		padding: 0.4rem;
		display: grid;
		gap: 0.1rem;
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 0.18s var(--ease),
			transform 0.18s var(--ease);
		background: var(--panel-solid);
		box-shadow: var(--shadow);
	}
	.menu-pop.show {
		opacity: 1;
		transform: translate(-50%, 0);
		pointer-events: auto;
	}
	.menu-pop a {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.7rem;
		align-items: start;
		padding: 0.55rem 0.7rem;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--ink);
	}
	.menu-pop a:hover,
	.menu-pop a[aria-current='page'] {
		background: var(--gold-soft);
	}
	.mi {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 8px;
		border: 1px solid var(--line);
		color: var(--gold);
		background: var(--bg-1);
	}
	.mt {
		display: grid;
	}
	.mn {
		font-weight: 600;
		color: var(--ink-bright);
		font-size: 0.82rem;
	}
	.md {
		color: var(--ink-faint);
		font-size: 0.76rem;
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.menu {
		display: none;
	}
	main {
		min-height: calc(100vh - var(--topbar-h) - 8rem);
	}
	.footer {
		margin-top: 6rem;
		border-top: 1px solid var(--line-faint);
		padding: 2.6rem 0 2rem;
		background: linear-gradient(180deg, transparent, var(--bg-1));
	}
	.foot {
		display: grid;
		grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr));
		gap: 2rem;
	}
	.f-about p {
		max-width: 26rem;
		margin-top: 0.8rem;
		font-size: 0.8rem;
		line-height: 1.6;
	}
	.brand.small {
		margin: 0;
	}
	.brand.small .brand-name {
		font-size: 0.95rem;
	}
	.f-col {
		display: grid;
		align-content: start;
		gap: 0.35rem;
		font-size: 0.8rem;
	}
	.f-col a {
		background: none;
		color: var(--ink-dim);
		justify-self: start;
	}
	.f-col a:hover {
		color: var(--gold-bright);
	}
	.f-head {
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		font-size: 0.68rem;
		color: var(--gold);
		margin: 0 0 0.3rem;
	}
	.foot-base {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		flex-wrap: wrap;
		border-top: 1px solid var(--line-faint);
		margin-top: 2rem;
		padding-top: 1.2rem;
		font-size: 0.74rem;
	}
	.foot-base .gh {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		background: none;
		color: var(--ink-faint);
	}
	@media (max-width: 1180px) {
		.brand-sub {
			display: none;
		}
	}
	@media (max-width: 920px) {
		.menu {
			display: inline-grid;
		}
		nav {
			display: none;
			position: absolute;
			top: calc(var(--topbar-h) - 0.2rem);
			right: 1rem;
			left: 1rem;
			flex-direction: column;
			align-items: stretch;
			background: var(--panel-solid);
			border: 1px solid var(--line);
			border-radius: var(--radius);
			box-shadow: var(--shadow);
			padding: 0.5rem;
		}
		nav.open {
			display: flex;
			animation: nav-in 0.2s var(--ease-out);
		}
		.menu-pop {
			position: static;
			transform: none;
			width: auto;
			opacity: 1;
			pointer-events: auto;
			box-shadow: none;
			border: 0;
			display: none;
		}
		.menu-pop.show {
			display: grid;
			transform: none;
		}
		.foot {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			gap: 1.75rem 1.5rem;
		}
		.f-about {
			grid-column: 1 / -1;
		}
	}
	@media (max-width: 520px) {
		.foot-base {
			flex-direction: column;
			gap: 0.6rem;
		}
	}
	@keyframes nav-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
</style>
