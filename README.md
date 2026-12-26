# markless-ecosystem-ci

The sites ported to [Markless](https://github.com/compiled-run/markless) by
[markless-migrate](https://github.com/compiled-run/markless-migrate), used as a regression suite for Markless
itself. Each suite builds one migrated site against a Markless commit, runs the site's build (and its own tests,
when it has any), serves it, and runs `markless-migrate check` on a sample of its routes against a capture of the
old site. The result is compared with Markless main's last nightly result, so only what got worse fails.

It follows [vite-ecosystem-ci](https://github.com/vitejs/vite-ecosystem-ci) and
[vuejs/ecosystem-ci](https://github.com/vuejs/ecosystem-ci): one file per suite in `suites/`, the framework
replaced by tarballs packed from the ref under test through package manager overrides, a PR comment trigger, a
nightly run, and a results table that compares each suite with main. It differs in what a suite checks: instead
of a project's test command, each suite runs the browser check that proved the port, route by route, and compares
failures one by one, not only pass or fail.

## How a run works

1. **Markless at the ref.** `ecosystem-ci.ts build` checks out the ref (or uses a checkout), runs `pnpm install`
   and `pnpm build`, and packs every published `@markless/*` package with `pnpm pack`. Private workspace packages
   (today `@markless/ui`, `@markless/icons`, `@markless/ui-tools`) are not overridden: a real site can only get
   them from npm, so the sites keep the published version.
2. **The site on those packs.** The markless-migrate checkout is pinned in `migrate.json`. For each suite, the
   site's `package.json` gets every `@markless/*` dependency pointed at its tarball, as a dependency and as an npm
   `overrides` entry (so a package that depends on another `@markless` package gets the packed one too). Then
   `npm install`, the suite's prepare steps, `npm run build`, and the site's own tests. A Markless that reads only
   `.tsui` files is packed with its `create-markless`, and the site is converted with `upgrade tsui` before the build
   (`src/tsui.ts`), since the pinned sites still have `.tsrx` files.
3. **A sealed network.** The site server and the checker run with every request going through the seal
   (`src/seal/server.ts`), an HTTP proxy. Chromium is pointed at it by `src/seal/preload.mjs`; Node processes get
   `HTTPS_PROXY` with `NODE_USE_ENV_PROXY=1` and trust the run's own certificate authority through
   `NODE_EXTRA_CA_CERTS`; the checker's own Playwright request client gets the proxy too. `src/seal/guard.mjs`
   refuses any TCP connection off the machine in the checker and the site server, so a request that would bypass
   the seal fails instead of reaching the network. The site under test (on `127.0.0.1`) is passed straight through. Every other request,
   the old site included (also an old site served on the machine, see `oldSite` below), is answered from
   `captures/<suite>/` and never reaches the network. A request the
   capture does not hold gets a 504 and is listed in the result as a miss.
4. **The check.** `markless-migrate check --old <the old site's real origin> --new http://127.0.0.1:<port>` on the
   lane's routes. The old side is the same origin the port was proved against, served from the capture, so the
   checker sees the same old pages every run.
5. **The comparison.** `ecosystem-ci.ts compare` reads every suite's result and `baselines/<lane>/<suite>.json`
   (main's last nightly result) and reports a regression when:
   - a step (install, build, test, serve, check) fails that passed on main;
   - a route has a failure main does not have (see below for what counts as the same failure);
   - JavaScript downloaded or run at load grows by more than 2 KB and 5% over main;
   - a route main checked could not be checked;
   - the site makes a request main does not make (a capture miss main did not have).
   A night that fails before it checks a route keeps that route's last known result, and a suite whose routes have
   no result on main is reported as not compared, never as "no regression".
   A route red on main too is a known red: it is listed with its owner and never fails a run. The baseline
   remembers every failure a main run showed in the last 7 days, not only the latest run's, because one run of a
   route does not show all of main's reds (two replays of one build disagreed on keyboard, hover and journey
   checks).

   Two failures are the same failure when their dimension, viewport and check match (the checker's own id also
   hashes measured numbers that move between replays). Four kinds of new failure are shown in the table but not
   counted, because two replays of one build on one runner disagreed on them: a responsiveness failure that is
   only about time (a first interaction that fetches code still counts), a control the exploration did not reach
   ("not exercised"), a new journey failure on a route main already has red on that dimension (one that logs
   a console error still counts), a motion's duration (not its shape), and a control the checker gave up on after its own 1.5 s timeout. A source map the checker fetches to
   name a source line is not a capture miss. A check that still varied after that is quarantined in its suite
   (`quarantine`, with the measured reason, an owner and an expiry at most two weeks out); an expired entry fails
   every run. A weight row is held by dimension `weight` and a check of `JavaScript executed` or `JavaScript downloaded`,
   so the other stays counted. `scripts/stability.ts` compares two replays the way `compare` does, and the record workflow runs it.

Each CI job also compares its own routes (`compare <suite> --shard i/n`) and is red when one of them regressed or a
step broke, so the suite is visible in the list of jobs. An expired quarantine entry belongs to no job; only the report
is red for it.

## Lanes

- **sample** (per pull request, release gate): a few routes per site, picked to cover the shapes that break:
  in-place navigation, big pages, dialogs and menus, keyed lists, idle or visible handlers, page scripts, theme
  classes and streaming. `node ecosystem-ci.ts list` prints each route and what it covers.
- **full** (nightly): every route each port is checked on, split into CI jobs of up to 25 routes. The sample
  runs in jobs of two routes.

## Cost

Measured on GitHub's `ubuntu-latest` runners on 2026-10-21:

- Building and packing Markless: one job, 45 to 50 s.
- The per-PR sample: 8 suites, 22 routes, 18 jobs of at most two routes each. A job takes 3 to 19 minutes:
  remix-notes and next-dashboard 3 to 4, realworld 4, docusaurus 5 to 10, alpinejs-dev 6 to 10, ag-grid 8,
  shadcn-admin 10 to 16, vite-dev 14 to 19. With the jobs in parallel, a run takes 20 to 25 minutes from start to
  the table, about 150 runner minutes in total.
- The nightly full lane: jobs of up to 25 routes, with the checker's own journey budget. docusaurus checks the same 8
  routes in both lanes: its whole 484-page build needs about 30 GB of heap, more than a runner has, so its prepare
  step removes every other page before the build.
- Captures: 26 MB for the eight suites, each body stored once and brotli-compressed.

The checker is memory-heavy (two Chromium contexts per route, two routes at once), so a job runs one suite shard and
nothing else. The checker runs as many routes at once as `--concurrency` says (2 by default).

## Triggers

Nothing here needs a stored secret, a GitHub App or a personal token.

- **A pull request comment.** A maintainer (owner, member or collaborator) comments `/ecosystem-ci run` (or
  `/ecosystem-ci run shadcn-admin realworld`) on a compiled-run/markless pull request. Markless's own
  `.github/workflows/ecosystem-ci.yml` checks out this public repository and the pull request's commit, runs the
  suites in its own Actions run (the jobs that build pull request code get a read-only token), and posts the table
  on the pull request with its own `GITHUB_TOKEN`.
- **A dispatch.** In compiled-run/markless: `gh workflow run ecosystem-ci.yml -f ref=<commit> [-f pr=<n>]`. Here:
  `gh workflow run nightly.yml -f ref=<branch, tag, commit or pr/<n>>`.
- **Every push to Markless main.** The per-PR sample runs on the pushed commit; a newer push cancels an older
  push's run.
- **The release.** Markless's release cut (`release.yml`, mode `cut`) dispatches its `ecosystem-ci.yml` on the
  release commit and does not wait for it; the GitHub Release notes link the run and what it found.

Ecosystem CI never blocks anything in Markless: no ruleset requires it, and the release does not wait for it. It
notifies instead. When a run on main or on a release commit finds a regression, `scripts/notify.ts` (run by
Markless's workflow with its own `GITHUB_TOKEN`) comments on every merged pull request that landed since main's
baseline was recorded, and opens or updates one issue in compiled-run/markless labelled `ecosystem-ci` that
mentions @thejackshelton. The next clean run on main closes that issue with a comment.
- **Nightly.** `nightly.yml` runs both lanes on Markless main every night, opens (or adds to) an issue labelled
  `ecosystem-regression` here when there are new reds, and commits the night's results to `baselines/`.

## Running it locally

```sh
npm install
# against a Markless checkout, one suite, the per-PR sample:
node ecosystem-ci.ts run shadcn-admin --markless-dir ../markless
# against a ref:
node ecosystem-ci.ts run --ref pr/123
# compare with the baseline:
node ecosystem-ci.ts compare --lane sample --markdown report.md
```

From a Markless checkout, `node scripts/ci/ecosystem-ci.mjs run shadcn-admin` fetches this repository into
`.ecosystem-ci/` and runs it against that checkout.

## Captures

`node ecosystem-ci.ts run <suite> --record` runs the suite against the live network and writes what every request
got into `captures/<suite>/` (`index.json`, and each body once, brotli-compressed, under `bodies/`). Record with
Markless main, so the capture holds what main's build asks for too, then rerun without `--record` twice to see the
replay is complete (no misses) and stable (the same failures). Only GET, HEAD and OPTIONS requests and
third-party reads are recorded; the old site's own writes are held back by the checker, and nothing else is sent.

## Suites

One file per site in `suites/`, with its route lists in `suites/routes/`. A suite that cannot run yet carries a
`disabled` reason, shown in every report.

| Suite | Old site | Sample covers | Status |
| --- | --- | --- | --- |
| ag-grid | https://mm-ag-grid-old.vercel.app | big page, keyed list, menu, onIdle, theme class | runs |
| alpinejs-dev | https://alpinejs.dev | big pages, page scripts, dialog, menu, keyed lists, onIdle, in-place navigation | runs |
| docusaurus | https://mm-docusaurus-old.vercel.app | theme class, menus, dialog, big page, in-place navigation, keyed list (8 of 484 pages built) | runs |
| htmx-org | https://htmx.org | big page, page scripts, menu | runs |
| next-dashboard | https://mm-next-dashboard-old.vercel.app | streaming, keyed lists, in-place navigation, signed-in role | runs |
| realworld | https://mm-realworld-old.vercel.app | in-place navigation, onIdle, keyed list | runs |
| remix-notes | https://mm-remix-notes-old.vercel.app | streaming, keyed list, in-place navigation, signed-in role | runs |
| shadcn-ui | http://localhost:4000 (ui.shadcn.com's Next.js build, served on the runner) | onIdle, theme class, menus, dialogs, big page, in-place navigation | runs |
| shadcn-admin | https://mm-shadcn-admin-old.vercel.app | dialogs, menus, theme class, keyed lists, onIdle, in-place navigation | runs |
| vite-dev | https://vite-dev-old.vercel.app | page scripts, theme class, dialog, menus, big page, in-place navigation | runs |
| vite-site (the migrate demo) | https://migrate-demo-old.vercel.app | menu, keyed list, onIdle | runs |

A suite can carry three more things, which ui.shadcn.com needs:

- `migrateRef`: a markless-migrate commit of its own (its app and the checker), checked out beside the pinned one.
- `snapshot`: files the port generates and does not commit (`convert`'s pages, components, copied assets and server
  handlers), as a `.tar.gz` release asset of markless-migrate, unpacked over the app before install. It is
  downloaded and checked against its sha256 before anything runs in the seal.
- `oldSite`: an old site served on the machine (`old` is a loopback origin such as `http://localhost:4000`). The
  seal records and replays that origin like any other host; only the site under test on `127.0.0.1` passes
  through. When recording and nothing answers at `old` yet, the suite's `setup` commands build the old site in the
  markless-migrate checkout and `serve` serves it; a replay answers it from the capture.

## Known reds

A red route on main is listed in its suite's baseline with its owner (`owner` on the route in
`baselines/<lane>/<suite>.json`), and in the "Known reds" part of every report. It is fixed in the port, in
markless-migrate, and the next nightly baseline drops it.
