import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Characters one Webflow Code Embed holds: https://webflow.com/updates/increased-custom-code-character-limit */
export const EMBED_LIMIT = 50_000;

/** Puts the built code into webflow/embed.html and leaves out the instructions, ready to paste into one Code Embed. */
export function fillEmbed(template: string, styles: string, script: string): string {
  return `${template
    .replace(/^<!--[\s\S]*?-->\s*/, '')
    .replace('/* kiln-estimator.css */', () => styles.trim())
    .replace('/* kiln-estimator.js */', () => script.trim().replaceAll('</script', '<\\/script'))
    .trim()}\n`;
}

/** Writes dist/embed.html from the files of the last build. */
export function writeEmbed(): string {
  const root = join(import.meta.dirname, '..');
  const read = (path: string): string => readFileSync(join(root, path), 'utf8');
  const embed = fillEmbed(read('webflow/embed.html'), read('dist/kiln-estimator.css'), read('dist/kiln-estimator.js'));
  writeFileSync(join(root, 'dist/embed.html'), embed);
  return embed;
}

if (import.meta.main) console.log(`dist/embed.html written, ${writeEmbed().length} characters`);
