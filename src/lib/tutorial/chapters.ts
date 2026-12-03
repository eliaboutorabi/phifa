/** The tutorial: what each chapter teaches, how long it takes, and where the paper uses it. */
import {
	ChartScatterIcon,
	HierarchyIcon,
	FunctionIcon,
	ChartHistogramIcon,
	NullIcon,
	TestIcon,
	CheckListIcon,
	NetworkIcon,
	PlaygroundIcon,
	StudiesIcon
} from '#lib/icons.js';

export interface Chapter {
	slug:
		| 'point-clouds'
		| 'rips'
		| 'homology'
		| 'persistence'
		| 'landscapes'
		| 'null-models'
		| 'mapper'
		| 'testing-maps'
		| 'evaluation'
		| 'graphs';
	title: string;
	short: string;
	minutes: number;
	part: 'Foundations' | 'Persistence' | 'Inference' | 'Graphs';
	icon: typeof ChartScatterIcon;
	usedIn: string;
	goals: string[];
}

export const chapters: Chapter[] = [
	{
		slug: 'point-clouds',
		title: 'Data as point clouds',
		short: 'Windows of returns and firm-years as points; distance, scale and correlation.',
		minutes: 8,
		part: 'Foundations',
		icon: ChartScatterIcon,
		usedIn: 'Every study; §2 of the paper',
		goals: [
			'Turn a window of returns, or a firm-year of ratios, into a point cloud',
			'Separate the scale of a cloud (its covariance trace) from its shape (its correlation)',
			'See why percentile ranks are used for accounting ratios'
		]
	},
	{
		slug: 'rips',
		title: 'Simplicial complexes',
		short: 'Vertices, edges and triangles; the Vietoris–Rips complex at scale ε.',
		minutes: 8,
		part: 'Foundations',
		icon: PlaygroundIcon,
		usedIn: '§2; Studies 1–4',
		goals: [
			'Define a simplicial complex and the Vietoris–Rips complex of a cloud',
			'Watch the complex grow as ε increases: a filtration',
			'Count simplices and see why the computation is cheap for 50 points'
		]
	},
	{
		slug: 'homology',
		title: 'Components and loops',
		short: 'Homology in degrees 0 and 1, Betti numbers, and loops that triangles fill.',
		minutes: 10,
		part: 'Foundations',
		icon: HierarchyIcon,
		usedIn: '§2; the H₁ summaries of Studies 1–4',
		goals: [
			'Read β₀ as the number of components and β₁ as the number of independent loops',
			'Compute the cycle rank of a graph, |E| − |V| + components',
			'See why a loop of a graph can vanish in a complex: a triangle fills it'
		]
	},
	{
		slug: 'persistence',
		title: 'Persistence',
		short: 'Births and deaths across scales: barcodes, diagrams and their stability.',
		minutes: 10,
		part: 'Persistence',
		icon: ChartHistogramIcon,
		usedIn: '§2; Studies 1–4',
		goals: [
			'Read a barcode and a persistence diagram',
			'Tell long-lived features from the short bars that noise always produces',
			'Understand stability: small moves of the points move the diagram only a little'
		]
	},
	{
		slug: 'landscapes',
		title: 'Landscapes and norms',
		short: 'From diagrams to functions; the closed form of the landscape norm and its scaling.',
		minutes: 9,
		part: 'Persistence',
		icon: FunctionIcon,
		usedIn: 'Proposition 1; Study 1',
		goals: [
			'Build the persistence landscape from tent functions',
			'Derive ‖λ‖₁ = ¼ Σ (d − b)², the identity behind Proposition 1',
			'See that the norm grows with the square of the data: scale is not shape'
		]
	},
	{
		slug: 'null-models',
		title: 'Null models and twins',
		short:
			'What a structureless cloud would look like: permutations, Gaussian and elliptical twins.',
		minutes: 14,
		part: 'Inference',
		icon: NullIcon,
		usedIn: 'Propositions 2 and 3; Study 1',
		goals: [
			'Run a rank test against twins and read its exact level',
			'See why Gaussian twins mistake heavy tails for missing topology',
			'Draw elliptical twins, which keep covariance and tails and nothing else'
		]
	},
	{
		slug: 'mapper',
		title: 'Mapper and Ball Mapper',
		short: 'Summarising a high-dimensional cloud as a graph, coloured by an outcome.',
		minutes: 10,
		part: 'Inference',
		icon: StudiesIcon,
		usedIn: 'Studies 2 and 3',
		goals: [
			'Build a Ball Mapper graph from a greedy ε-net',
			'Colour the graph by the rate of an outcome in each ball',
			'See how the picture changes with ε'
		]
	},
	{
		slug: 'testing-maps',
		title: 'Testing a map',
		short: 'Moran’s I, label permutations, and the linear-score null.',
		minutes: 14,
		part: 'Inference',
		icon: TestIcon,
		usedIn: 'Studies 2 and 3; the methods note',
		goals: [
			'Measure spatial structure on a graph with Moran’s I',
			'See why label permutations reject almost always for a useful score',
			'Shuffle labels within bins of a linear score, and compare statistics by power'
		]
	},
	{
		slug: 'evaluation',
		title: 'Honest evaluation',
		short: 'Out-of-sample tests, AUC and average precision, bootstraps and placebo calibration.',
		minutes: 12,
		part: 'Inference',
		icon: CheckListIcon,
		usedIn: 'Studies 1–4; the validation standards',
		goals: [
			'Read AUC and average precision, and why the latter depends on the base rate',
			'Keep the future out of the past: expanding windows with a gap',
			'Calibrate a pre-crash trend statistic against a placebo'
		]
	},
	{
		slug: 'graphs',
		title: 'Graphs, cycles and flows',
		short: 'Cycle rank, flag complexes filtered by edge weights, and acyclic transaction graphs.',
		minutes: 10,
		part: 'Graphs',
		icon: NetworkIcon,
		usedIn: 'Studies 4 and 5',
		goals: [
			'Filter a weighted graph and its flag complex',
			'Separate cycles that triangles fill from essential ones',
			'See why a Bitcoin transaction graph has no directed cycles'
		]
	}
];

export const chapterIndex = (slug: Chapter['slug']) => chapters.findIndex((c) => c.slug === slug);
