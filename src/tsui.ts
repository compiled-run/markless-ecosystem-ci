// A port pinned before Markless read only `.tsui` files, converted by the command an app's owner would run.
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exec } from './exec.ts';

const NOT_SOURCE = /(^|\/)(node_modules|\.output|\.markless|\.vite|public)\//;
const CODE = /\.(tsrx|[cm]?[jt]sx?|mdx?)$/;

/**
 * Converts the port in `appDir`, which must be in a git checkout. `cli` is the packed `create-markless`, installed
 * into `toolDir`. The command leaves out what git ignores, and some ports ignore the pages their converter wrote, so
 * those are added to the checkout's index first. It also leaves the file names that a script writes, so in the
 * suite's `pageWriters` every quoted name that ends in `.tsrx` gets the new ending here.
 */
export async function convertToTsui(appDir: string, cli: string, toolDir: string, pageWriters: readonly string[] = []): Promise<void> {
	const git = async (...args: string[]) => (await exec('git', args, { cwd: appDir, quiet: true })).output;
	// Packages are left out by git itself: with them the list can pass what exec keeps of an output, which drops its start.
	const listIgnored = async () => (await git('ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--', '.', ':(exclude,glob)**/node_modules/**')).split('\0').filter((file) => CODE.test(file) && !NOT_SOURCE.test(file));
	const sources = await listIgnored();
	await rm(toolDir, { recursive: true, force: true });
	await mkdir(toolDir, { recursive: true });
	await writeFile(join(toolDir, 'package.json'), '{ "private": true }\n');
	if (sources.length) {
		const list = join(toolDir, 'ignored.txt');
		await writeFile(list, sources.join('\0'));
		await git('add', '--force', `--pathspec-from-file=${list}`, '--pathspec-file-nul');
	}
	await exec('npm', ['install', '--no-audit', '--no-fund', cli], { cwd: toolDir, quiet: true });
	await exec('node', [join(toolDir, 'node_modules', 'create-markless', 'dist', 'node.js'), 'upgrade', 'tsui', '.', '--allow-dirty'], { cwd: appDir, quiet: true });
	// A page that prepare removed is still in the index.
	const listed = (await git('ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.tsrx')).split('\0');
	const left = [...listed, ...(await listIgnored())].filter((file) => file.endsWith('.tsrx') && existsSync(join(appDir, file)));
	if (left.length) throw new Error(`the .tsui conversion left ${left.length} .tsrx files, such as ${left[0]}`);
	if (!pageWriters.length) return;
	for (const file of (await git('ls-files', '-z', '--cached', '--', ...pageWriters)).split('\0').filter((path) => CODE.test(path))) {
		const path = join(appDir, file);
		const text = await readFile(path, 'utf8');
		const renamed = text.replace(/\.tsrx(?=['"`])/g, '.tsui');
		if (renamed !== text) await writeFile(path, renamed);
	}
}
