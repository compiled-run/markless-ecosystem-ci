import type { Suite } from '../src/types.ts';
import full from './routes/htmx-org.json' with { type: 'json' };

export default {
	name: 'htmx-org',
	app: 'examples/htmx-org-markless',
	// The pin plus markless-migrate #768: its element() handles that may be missing say | undefined (Markless #1203).
	migrateRef: 'e0ce045ab472632e87f8118ec7a8a66247ec8e13',
	old: 'https://htmx.org',
	pageWriters: ['scripts/import-htmx-org.ts'],
	owner: 'markless-migrate htmx-org port (thejackshelton)',
	quarantine: [
		{
			route: "*",
			dimension: "a11y",
			check: "type \"Sample text from markless-migrate\" into textbox, then press Enter on link",
			reason: "the checker presses Enter on a different search-result link each run (htmx-1-compat, then sse) and the old site's link drops or keeps the trailing slash per page; the row tracks which link was chosen, not Markless (2026-10-24 main runs 40102414697 and 40103772413); out when markless-migrate picks interactions deterministically (compiled-run/markless-migrate#108). Reviewed 2026-12-24: needed in 3 of 9 comparisons, the last in run 51641951493; not fixed because a newer checker would make this suite's stored nights incomparable, a change of its own",
			owner: "markless-migrate checker (thejackshelton)",
			until: "2027-01-07",
		},
	],
	routes: {
		sample: [
			{ route: '/', covers: ['menu'] },
			{ route: '/docs/', covers: ['big page'] },
			{ route: '/examples/click-to-edit/', covers: ['page script', 'keyed list'] },
			{ route: '/attributes/hx-indicator/', covers: ['page script'] },
		],
		full,
	},
} satisfies Suite;
