import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = (path: string): string => readFileSync(join(root, path), 'utf8').trim();

/** Fills the built code into webflow/embed.html and leaves out the instructions, ready to paste into one Code Embed. */
export function makeEmbed(): string {
  const script = read('dist/kiln-estimator.js').replaceAll('</script', '<\\/script');
  return `${read('webflow/embed.html')
    .replace(/^<!--[\s\S]*?-->\s*/, '')
    .replace('/* kiln-estimator.css */', () => read('dist/kiln-estimator.css'))
    .replace('/* kiln-estimator.js */', () => script)}\n`;
}

export function writeEmbed(): string {
  const embed = makeEmbed();
  writeFileSync(join(root, 'dist/embed.html'), embed);
  return embed;
}

if (import.meta.main) console.log(`dist/embed.html written, ${writeEmbed().length} characters`);
