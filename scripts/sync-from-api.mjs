#!/usr/bin/env node
/**
 * Regenerate crawlers.json from a local CrawlClick API checkout.
 *
 *   npm run sync                         # reads ../api-crawlclick-com
 *   API_DIR=/path/to/api npm run sync
 *
 * The registry is compiled into the CrawlClick API (crates/crawler-id/src/registry.rs) and exported
 * by its `crawlclick registry` command. This is the same step docs.crawlclick.com runs for
 * https://docs.crawlclick.com/crawlers.json, so this file and that one come from the same list.
 *
 * The API repository is private; outside contributors cannot run this. Propose corrections as an
 * issue instead (see CONTRIBUTING.md); a maintainer changes the API registry and re-syncs.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const API = process.env.API_DIR ?? join(ROOT, '..', 'api-crawlclick-com');

if (!existsSync(join(API, 'Cargo.toml'))) {
  console.error(`no API checkout at ${API}; set API_DIR`);
  process.exit(2);
}

const run = (cmd, args) =>
  execFileSync(cmd, args, { cwd: API, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

// Prefer an installed binary; fall back to building it from the checkout.
let out;
try {
  out = run('crawlclick', ['registry']);
} catch {
  out = run('cargo', ['run', '-q', '-p', 'crawlclick', '--', 'registry']);
}

const parsed = JSON.parse(out);
if (!Array.isArray(parsed.agents) || parsed.agents.length === 0) {
  console.error('`crawlclick registry` returned no agents; refusing to write an empty registry');
  process.exit(1);
}
writeFileSync(join(ROOT, 'crawlers.json'), JSON.stringify(parsed, null, 2) + '\n');

const commit = run('git', ['rev-parse', '--short', 'HEAD']).trim();
console.error(`synced ${parsed.agents.length} agents (reviewed ${parsed.last_reviewed}) from api ${commit}`);
console.error('now: npm test');
