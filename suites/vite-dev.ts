import type { Suite } from '../src/types.ts';
import full from './routes/vite-dev.json' with { type: 'json' };

export default {
	name: 'vite-dev',
	app: 'examples/vite-dev-markless',
	old: 'https://vite-dev-old.vercel.app',
	owner: 'markless-migrate vite-dev port (thejackshelton)',
	quarantine: [
		{
			route: '/',
			dimension: 'css',
			check: 'computed style in',
			reason: 'two loads of one build size the Rive canvases and the sections around them differently (record run 39658620227). Reviewed 2026-12-24: needed in 40 of 87 comparisons of a night with the night before, last on 2026-12-04, nearly all in these three checks, so the entry for every check of the page is now these three; not fixed because the canvases take their size as they load',
			owner: 'markless-migrate vite-dev port (thejackshelton)',
			until: '2027-01-07',
		},
		{
			route: '/',
			dimension: 'visual',
			check: 'screenshot',
			reason: 'two loads of one build size the Rive canvases and the sections around them differently (record run 39658620227). Reviewed 2026-12-24: needed in 40 of 87 comparisons of a night with the night before, last on 2026-12-04, nearly all in these three checks, so the entry for every check of the page is now these three; not fixed because the canvases take their size as they load',
			owner: 'markless-migrate vite-dev port (thejackshelton)',
			until: '2027-01-07',
		},
		{
			route: '/',
			dimension: 'weight',
			check: 'JavaScript executed',
			reason: 'two loads of one build size the Rive canvases and the sections around them differently (record run 39658620227). Reviewed 2026-12-24: needed in 40 of 87 comparisons of a night with the night before, last on 2026-12-04, nearly all in these three checks, so the entry for every check of the page is now these three; not fixed because the canvases take their size as they load',
			owner: 'markless-migrate vite-dev port (thejackshelton)',
			until: '2027-01-07',
		},
	],
	routes: {
		sample: [
			{ route: '/', covers: ['page script', 'keyed list', 'theme class', 'menu'] },
			{ route: '/guide/', covers: ['theme class', 'dialog', 'menu'] },
			{ route: '/guide/features', covers: ['in-place navigation'] },
			{ route: '/config/build-options', covers: ['big page'] },
			{ route: '/live', covers: ['page script'] },
		],
		full,
	},
} satisfies Suite;
