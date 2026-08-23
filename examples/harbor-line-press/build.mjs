#!/usr/bin/env node
/**
 * Second consumer example: a fictional letterpress studio.
 *
 * This file is the whole integration. It reads two JSON documents, hands them
 * to the public renderFlagship({ brief, contract }) interface through the
 * shared build boundary, and writes a static site into a directory you name.
 * There is no default output directory: nothing is written unless you ask.
 *
 * Usage:
 *   node examples/harbor-line-press/build.mjs --out <directory>
 *   node examples/harbor-line-press/build.mjs --out <directory> --check
 *
 * --check re-renders and compares against files already in <directory>
 * without writing anything.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { buildDemo } from '../../scripts/build-demo.mjs';

export const EXAMPLE_ID = 'harbor-line-press';
export const BRIEF_URL = new URL('./brief.json', import.meta.url);
export const CONTRACT_URL = new URL('./contract.json', import.meta.url);
export const RETRIEVAL_URL = new URL('./retrieval.json', import.meta.url);
export const RUNTIME_URL = new URL('../../packages/pipeline/index.mjs', import.meta.url);

export class ExampleUsageError extends Error {
  constructor(message) {
    super(`[example:${EXAMPLE_ID}] ${message}`);
    this.name = 'ExampleUsageError';
    this.code = 'EXAMPLE_USAGE';
  }
}

/**
 * Render this example into outDir. Pure delegation: the deterministic double
 * render, manifest digests, safe-path rejection, source-visible core check and
 * reduced-motion check all live in the shared build boundary.
 */
export async function buildExample({ outDir, check = false } = {}) {
  if (typeof outDir !== 'string' || outDir.trim().length === 0) {
    throw new ExampleUsageError('an output directory is required');
  }
  const result = await buildDemo({
    runtimeUrl: RUNTIME_URL,
    briefUrl: BRIEF_URL,
    contractUrl: CONTRACT_URL,
    retrievalUrl: RETRIEVAL_URL,
    outDir: path.resolve(outDir),
    check,
  });
  return Object.freeze({ exampleId: EXAMPLE_ID, ...result });
}

export function parseCli(argv) {
  let outDir = null;
  let check = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--check') check = true;
    else if (argument === '--out') outDir = argv[++index] ?? null;
    else if (argument.startsWith('--out=')) outDir = argument.slice('--out='.length);
    else throw new ExampleUsageError(`unknown option ${argument}; usage: --out <directory> [--check]`);
  }
  if (!outDir) throw new ExampleUsageError('--out <directory> is required; this example never writes to a default location');
  return { outDir, check };
}

const isCli = process.argv[1]
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCli) {
  try {
    const result = await buildExample(parseCli(process.argv.slice(2)));
    process.stdout.write(
      `[example:${EXAMPLE_ID}] ${result.mode} ${result.fileCount} files with ${result.rendererId} (${result.inputSha256})\n`,
    );
  } catch (error) {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exitCode = 1;
  }
}

export const EXAMPLE_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
