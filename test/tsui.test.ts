import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { exec } from '../src/exec.ts';
import { convertToTsui } from '../src/tsui.ts';

/** A stand-in for create-markless: renames every .tsrx file git lists as the real one does, and none when `idle`. */
const command = (idle: boolean) => `const { execFileSync } = require('node:child_process');
const { existsSync, renameSync } = require('node:fs');
if (process.argv.slice(2).join(' ') !== 'upgrade tsui . --allow-dirty') throw new Error(process.argv.join(' '));
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\\0');
if (!${idle}) for (const file of new Set(files)) if (file.endsWith('.tsrx') && existsSync(file)) renameSync(file, file.replace('.tsrx', '.tsui'));
`;

async function converted(idle: boolean, packages = 0): Promise<{ has: (path: string) => boolean; script: string }> {
	const root = await mkdtemp(join(tmpdir(), 'tsui-'));
	try {
		const app = join(root, 'repo/examples/app');
		const files: Record<string, string> = {
			'repo/examples/app/.gitignore': 'pages/\nnode_modules/\n',
			'repo/examples/app/document.tsrx': '',
			'repo/examples/app/removed.tsrx': '',
			'repo/examples/app/pages/index.tsrx': '',
			'repo/examples/app/node_modules/other/a.tsrx': '',
			'repo/examples/app/importer/run.ts': "write(`pages/${name}.tsrx`, converted.tsrx, 'a.tsrx');\n",
			'cli/package.json': '{ "name": "create-markless", "version": "1.0.0" }',
			'cli/dist/node.js': command(idle),
		};
		// Enough ignored package files to pass the 2 MB of output that exec keeps.
		if (packages) for (let i = 0; i < packages; i++) files[`repo/examples/app/node_modules/${'long-folder-name-'.repeat(12)}/${'f'.repeat(200)}${i}.js`] = '';
		for (const [path, text] of Object.entries(files)) {
			await mkdir(dirname(join(root, path)), { recursive: true });
			await writeFile(join(root, path), text);
		}
		await exec('git', ['init', '-q'], { cwd: join(root, 'repo'), quiet: true });
		await exec('git', ['add', '.'], { cwd: join(root, 'repo'), quiet: true });
		await rm(join(app, 'removed.tsrx'));
		await exec('npm', ['pack', '--silent', '--pack-destination', root], { cwd: join(root, 'cli'), quiet: true });
		await convertToTsui(app, join(root, 'create-markless-1.0.0.tgz'), join(root, 'tool'), ['importer']);
		const there = new Set(['document.tsui', 'pages/index.tsui', 'node_modules/other/a.tsrx'].filter((path) => existsSync(join(app, path))));
		return { has: (path) => there.has(path), script: await readFile(join(app, 'importer/run.ts'), 'utf8') };
	} finally {
		await rm(root, { recursive: true });
	}
}

test('a port is converted, the pages it ignores in git too, and its packages are left alone', async () => {
	const { has } = await converted(false);
	assert.ok(has('document.tsui'));
	assert.ok(has('pages/index.tsui'));
	assert.ok(has('node_modules/other/a.tsrx'));
});

test('a conversion that leaves a .tsrx file behind fails', async () => {
	await assert.rejects(converted(true), /left 2 \.tsrx files, such as document\.tsrx/);
});

test('a script that writes pages writes them with the new ending, and its own names stay', async () => {
	assert.equal((await converted(false)).script, "write(`pages/${name}.tsui`, converted.tsrx, 'a.tsui');\n");
});

test('ignored pages are found however many files the installed packages have', async () => {
	const { has } = await converted(false, 5_000);
	assert.ok(has('document.tsui'));
	assert.ok(has('pages/index.tsui'));
});
