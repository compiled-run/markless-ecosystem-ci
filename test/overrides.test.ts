import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { MarklessPacks } from '../src/markless.ts';
import { applyOverrides } from '../src/run-suite.ts';

const plugin = '@markless/typescript-plugin';

async function overridden(spec: string, tarballs: Record<string, string>): Promise<Record<string, any>> {
	const dir = await mkdtemp(join(tmpdir(), 'overrides-'));
	try {
		await writeFile(join(dir, 'here.tgz'), '');
		await writeFile(
			join(dir, 'package.json'),
			JSON.stringify({
				dependencies: { '@markless/core': 'file:./gone/core.tgz', '@markless/other': 'file:./gone/other.tgz' },
				devDependencies: { [plugin]: spec },
				overrides: { [plugin]: spec },
			}),
		);
		await applyOverrides(dir, { sha: 'abc', version: '0.27.0', tarballs, unpublished: [] } as MarklessPacks);
		return JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
	} finally {
		await rm(dir, { recursive: true });
	}
}

test('a removed package whose tarball is not there is taken out, any other missing one stays', async () => {
	const pkg = await overridden('file:./gone/plugin.tgz', { '@markless/core': '/packs/core.tgz' });
	assert.deepEqual(pkg.devDependencies, {});
	assert.deepEqual(pkg.overrides, { '@markless/core': 'file:/packs/core.tgz' });
	assert.deepEqual(pkg.dependencies, { '@markless/core': 'file:/packs/core.tgz', '@markless/other': 'file:./gone/other.tgz' });
});

test('it stays when it can be installed: from npm, from its own tarball, or from the packs', async () => {
	assert.equal((await overridden('0.9.0', {})).devDependencies[plugin], '0.9.0');
	assert.equal((await overridden('file:./here.tgz', {})).devDependencies[plugin], 'file:./here.tgz');
	assert.equal((await overridden('file:./gone/plugin.tgz', { [plugin]: '/packs/plugin.tgz' })).devDependencies[plugin], 'file:/packs/plugin.tgz');
});
