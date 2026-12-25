// Validates crawlers.json against the invariants the CrawlClick API's registry keeps.
// Zero dependencies: `node --test`. The schema file documents the shape; these checks enforce it
// plus the cross-field rules a JSON Schema cannot express cleanly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const text = readFileSync(join(ROOT, 'crawlers.json'), 'utf8');
const registry = JSON.parse(text);
const schema = JSON.parse(readFileSync(join(ROOT, 'schema', 'crawlers.schema.json'), 'utf8'));
const agentSchema = schema.$defs.agent;
const PHASES = agentSchema.properties.phase.enum;
const BILLABLE_PHASES = new Set(['search_index', 'user_live', 'agentic']);
const KEY_DIR_PATH = '/.well-known/http-message-signatures-directory';

function isHttpsUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname.includes('.');
  } catch {
    return false;
  }
}

test('crawlers.json keeps the generated formatting', () => {
  assert.equal(text, JSON.stringify(registry, null, 2) + '\n',
    'crawlers.json is not in generated format: run npm run sync, do not edit by hand');
});

test('last_reviewed is no later than tomorrow in UTC', () => {
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  assert.ok(registry.last_reviewed <= tomorrow.toISOString().slice(0, 10),
    'last_reviewed is in the future: check the API review date and run npm run sync');
});

test('top level has exactly last_reviewed and agents', () => {
  assert.deepEqual(Object.keys(registry).sort(), ['agents', 'last_reviewed']);
  assert.match(registry.last_reviewed, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(!Number.isNaN(Date.parse(`${registry.last_reviewed}T00:00:00Z`)), 'last_reviewed is a real date');
  assert.ok(Array.isArray(registry.agents) && registry.agents.length > 0);
});

test('every agent has exactly the schema fields with the right types', () => {
  const fields = [...agentSchema.required].sort();
  for (const a of registry.agents) {
    assert.deepEqual(Object.keys(a).sort(), fields, `${a.id}: field set`);
    for (const k of ['id', 'vendor', 'product', 'docs']) assert.equal(typeof a[k], 'string', `${a.id}.${k}`);
    for (const k of ['ad_eligible', 'supports_signature']) assert.equal(typeof a[k], 'boolean', `${a.id}.${k}`);
    for (const k of ['ua_match', 'rdns_suffixes']) assert.ok(Array.isArray(a[k]), `${a.id}.${k}`);
    for (const k of ['ip_range_source', 'signature_agent', 'key_directory'])
      assert.ok(a[k] === null || typeof a[k] === 'string', `${a.id}.${k}`);
  }
});

test('each vendor has a single spelling', () => {
  const spellings = new Map();
  for (const { vendor } of registry.agents) {
    const key = vendor.toLowerCase().replace(/[ .-]/g, '');
    if (spellings.has(key)) {
      assert.equal(vendor, spellings.get(key),
        `vendor "${vendor}" also spelled "${spellings.get(key)}"`);
    } else {
      spellings.set(key, vendor);
    }
  }
});

test('ids are unique, lower-case slugs', () => {
  const ids = registry.agents.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id');
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/, id);
});

test('phase is a known value', () => {
  for (const a of registry.agents) assert.ok(PHASES.includes(a.phase), `${a.id}: ${a.phase}`);
});

test('training and unknown crawls are never ad-eligible', () => {
  for (const a of registry.agents)
    if (a.ad_eligible) assert.ok(BILLABLE_PHASES.has(a.phase), `${a.id} is ad_eligible in phase ${a.phase}`);
});

test('every entry cites the vendor documentation over https', () => {
  for (const a of registry.agents) assert.ok(isHttpsUrl(a.docs), `${a.id}: docs ${a.docs}`);
});

test('ua_match tokens are lower-case, non-empty and unique within an entry', () => {
  for (const a of registry.agents) {
    assert.equal(new Set(a.ua_match).size, a.ua_match.length, `${a.id}: duplicate token`);
    for (const t of a.ua_match) {
      assert.ok(t.length > 0, `${a.id}: empty token`);
      assert.equal(t, t.toLowerCase(), `${a.id}: token ${t} must be lower-case (matching lower-cases the UA)`);
    }
  }
});

test('an agent with no user-agent token can still be identified by its Signature-Agent', () => {
  for (const a of registry.agents)
    if (a.ua_match.length === 0) assert.ok(a.signature_agent, `${a.id}: no ua_match and no signature_agent`);
});

test('reverse-DNS suffixes start with a dot', () => {
  for (const a of registry.agents)
    for (const s of a.rdns_suffixes) assert.match(s, /^\.[a-z0-9.-]+[a-z]$/, `${a.id}: ${s}`);
});

test('range files, signature agents and key directories are https URLs', () => {
  for (const a of registry.agents)
    for (const k of ['ip_range_source', 'signature_agent', 'key_directory'])
      if (a[k] !== null) assert.ok(isHttpsUrl(a[k]), `${a.id}.${k}: ${a[k]}`);
});

test('key directories live at the RFC well-known path, and only for signing agents', () => {
  for (const a of registry.agents) {
    if (a.key_directory !== null) {
      assert.ok(new URL(a.key_directory).pathname === KEY_DIR_PATH, `${a.id}: ${a.key_directory}`);
      assert.ok(a.supports_signature, `${a.id}: key_directory without supports_signature`);
    }
    if (a.signature_agent !== null) assert.ok(a.supports_signature, `${a.id}: signature_agent without supports_signature`);
  }
});

test('each signing agent has a key directory for its vendor', () => {
  const vendors = new Set(registry.agents
    .filter((a) => a.key_directory !== null)
    .map((a) => a.vendor.toLowerCase()));
  for (const a of registry.agents) {
    if (a.supports_signature)
      assert.ok(vendors.has(a.vendor.toLowerCase()), `${a.id} signs but vendor ${a.vendor} has no key_directory`);
  }
});

test('signature agents are unique, so a Signature-Agent header names one entry', () => {
  const norm = registry.agents
    .map((a) => a.signature_agent)
    .filter((s) => s !== null)
    .map((s) => s.toLowerCase().replace(/\/+$/, ''));
  assert.equal(new Set(norm).size, norm.length);
});

test('no earlier token shadows a later entry entirely (first match wins)', () => {
  // For every later entry, at least one of its tokens must not contain an earlier entry's token,
  // otherwise the later entry could never be matched by user agent.
  const agents = registry.agents;
  for (let j = 0; j < agents.length; j++) {
    if (agents[j].ua_match.length === 0) continue;
    const reachable = agents[j].ua_match.some(
      (tok) => !agents.slice(0, j).some((earlier) => earlier.ua_match.some((e) => tok.includes(e))),
    );
    assert.ok(reachable, `${agents[j].id} is shadowed by an earlier entry`);
  }
});
