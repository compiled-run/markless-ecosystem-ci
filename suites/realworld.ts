import type { Suite } from '../src/types.ts';
import full from './routes/realworld.json' with { type: 'json' };

export default {
	name: 'realworld',
	app: 'examples/realworld-markless',
	// The pin plus markless-migrate #768: its element() handles that may be missing say | undefined (Markless #1203).
	migrateRef: 'e0ce045ab472632e87f8118ec7a8a66247ec8e13',
	old: 'https://mm-realworld-old.vercel.app',
	owner: 'markless-migrate realworld port (thejackshelton)',
	env: {
		API_ORIGIN: 'https://mm-realworld-api.vercel.app',
	},
	routes: {
		sample: [
			{ route: '/', covers: ['in-place navigation', 'idle or visible handler', 'keyed list'] },
			{ route: '/article/Notes-from-a-hackathon-16449bd5', covers: ['idle or visible handler'] },
			{ route: '/profile/ada', covers: ['in-place navigation'] },
			{ route: '/tag/dragons', covers: ['in-place navigation'] },
		],
		full,
	},
} satisfies Suite;
