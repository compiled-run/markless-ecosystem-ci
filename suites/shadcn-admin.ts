import type { Suite } from '../src/types.ts';
import full from './routes/shadcn-admin.json' with { type: 'json' };

export default {
	name: 'shadcn-admin',
	app: 'examples/shadcn-admin-markless',
	// The pin plus the port on Markless 0.26.0 (shared() scopes app and subtree, @markless/ui 0.26.0).
	migrateRef: '1de2a61740d1cc5b5a21af8906faba1fffae18a3',
	old: 'https://mm-shadcn-admin-old.vercel.app',
	owner: 'markless-migrate shadcn-admin port (thejackshelton)',
	install: ['--legacy-peer-deps'],
	quarantine: [
		{
			route: "/",
			dimension: "visual",
			check: "screenshot in viewport width 1024px",
			reason: "red in one of four sample runs of builds with the same / (nightly runs 39658669659 and 39662326118 clean, 39662760853 367 pixels apart at the forced 1024 px width; the page draws its charts at load). Reviewed 2026-12-24: needed in 2 of 13 comparisons of a night with the night before, last on 2026-10-27; the suite has not built since; not fixed because a newer checker would make this suite's stored nights incomparable, a change of its own",
			owner: "markless-migrate checker (thejackshelton)",
			until: "2027-01-07",
		},
	],
	routes: {
		sample: [
			{ route: '/', covers: ['in-place navigation', 'menu', 'theme class'] },
			{ route: '/users', covers: ['dialog', 'menu', 'big page'] },
			{ route: '/apps', covers: ['keyed list'] },
			{ route: '/settings/account', covers: ['idle or visible handler', 'keyed list'] },
			{ route: '/settings/appearance', covers: ['theme class', 'idle or visible handler'] },
		],
		full,
	},
} satisfies Suite;
