#!/usr/bin/env node

/**
 * Generates docs/TOOLS.md from the built server, so the reference can never
 * drift from the code. Run with `npm run docs:tools` after `npm run build`.
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from '../dist/server.js';

const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
const server = createServer();
await server.connect(serverTransport);
const client = new Client({ name: 'docs-generator', version: '1.0.0' });
await client.connect(clientTransport);

const { tools } = await client.listTools();
const { prompts } = await client.listPrompts();
const { resources } = await client.listResources();
await client.close();

const GROUPS = [
  ['Läroplansdata (Syllabus API)', (name) => /subject|course|program$|programs$|curriculum|syllabus/.test(name)],
  ['Skolenhetsregistret', (name) => /registry|organizer|education_providers|contracts/.test(name)],
  ['Diagnostik', (name) => name === 'health_check'],
  ['Skolor, statistik och utbildningar (Planned Educations API)', () => true],
];

const grouped = new Map(GROUPS.map(([title]) => [title, []]));
for (const tool of tools) {
  const [title] = GROUPS.find(([, test]) => test(tool.name));
  grouped.get(title).push(tool);
}
const order = [GROUPS[0][0], GROUPS[3][0], GROUPS[1][0], GROUPS[2][0]];

const cell = (text) => String(text ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');

function typeOf(schema) {
  if (schema.enum) return schema.enum.map((value) => `\`${value}\``).join(', ');
  if (schema.type === 'array') return 'lista';
  return { string: 'text', integer: 'heltal', number: 'tal', boolean: 'true/false' }[schema.type] ?? schema.type ?? '';
}

const lines = [
  '# Verktygsreferens',
  '',
  '> Den här filen genereras från koden med `npm run docs:tools`. Redigera den inte för hand.',
  '',
  `Servern har **${tools.length} verktyg**, **${prompts.length} promptmallar** och **${resources.length} resurser**. Alla verktyg är skrivskyddade: de läser data från Skolverkets öppna API:er och ändrar ingenting.`,
  '',
];

for (const title of order) {
  const group = grouped.get(title);
  lines.push(`## ${title}`, '');
  for (const tool of group) {
    lines.push(`### \`${tool.name}\``, '', `**${tool.title ?? tool.name}.** ${tool.description}`, '');
    const properties = Object.entries(tool.inputSchema.properties ?? {});
    if (properties.length === 0) {
      lines.push('Inga parametrar.', '');
      continue;
    }
    const required = new Set(tool.inputSchema.required ?? []);
    lines.push('| Parameter | Typ | Krävs | Beskrivning |', '| --- | --- | --- | --- |');
    for (const [name, schema] of properties) {
      const fallback = schema.default !== undefined ? ` Standard: \`${schema.default}\`.` : '';
      lines.push(`| \`${name}\` | ${cell(typeOf(schema))} | ${required.has(name) ? 'ja' : ''} | ${cell(schema.description)}${fallback} |`);
    }
    lines.push('');
  }
}

lines.push('## Promptmallar', '', '| Namn | Beskrivning | Argument |', '| --- | --- | --- |');
for (const prompt of prompts) {
  const args = (prompt.arguments ?? []).map((arg) => `\`${arg.name}\`${arg.required ? '' : ' (valfri)'}`).join(', ');
  lines.push(`| \`${prompt.name}\` | ${cell(prompt.description)} | ${args} |`);
}

lines.push('', '## Resurser', '', '| URI | Innehåll |', '| --- | --- |');
for (const resource of resources) lines.push(`| \`${resource.uri}\` | ${cell(resource.description)} |`);
lines.push('');

const target = fileURLToPath(new URL('../docs/TOOLS.md', import.meta.url));
writeFileSync(target, lines.join('\n'));
console.log(`Skrev ${target} (${tools.length} verktyg)`);
