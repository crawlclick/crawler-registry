// Only the structural subset used by crawlers.schema.json is needed here.
// Constraints such as patterns and minimum lengths still require runtime validation.
import { readFileSync, writeFileSync } from 'node:fs';

const schema = JSON.parse(readFileSync(new URL('../schema/crawlers.schema.json', import.meta.url), 'utf8'));
const target = new URL('../types/crawlers.d.ts', import.meta.url);

function typeOf(field) {
  if (field.$ref === '#/$defs/agent') return 'Agent';
  if (field.$ref === '#/$defs/url') return typeOf(schema.$defs.url);
  if (field.enum) return field.enum.map(value => JSON.stringify(value)).join(' | ');
  if (field.oneOf) return field.oneOf.map(typeOf).join(' | ');
  if (field.type === 'array') return `Array<${typeOf(field.items)}>`;
  if (['string', 'boolean', 'null'].includes(field.type)) return field.type;
  throw new Error(`Unsupported field: ${JSON.stringify(field)}`);
}

function declaration(name, object) {
  const members = Object.entries(object.properties).map(([key, field]) => {
    const optional = object.required?.includes(key) ? '' : '?';
    return `  ${JSON.stringify(key)}${optional}: ${typeOf(field)};`;
  });
  return [`export interface ${name} {`, ...members, '}'].join('\n');
}

const output = [
  '// Generated from schema/crawlers.schema.json by npm run generate:types. Do not edit.',
  declaration('Crawlers', schema),
  declaration('Agent', schema.$defs.agent),
].join('\n\n') + '\n';

if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8').replaceAll('\r\n', '\n') !== output) {
    console.error('types/crawlers.d.ts is out of date. Run npm run generate:types.');
    process.exitCode = 1;
  }
} else {
  writeFileSync(target, output);
}
