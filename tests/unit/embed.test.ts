import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { EMBED_LIMIT, fillEmbed } from '../../scripts/make-embed.ts';

const root = join(import.meta.dirname, '../..');
let embed = '';

beforeAll(async () => {
  const [result] = [await build({ root, logLevel: 'silent', build: { write: false } })].flat();
  if (!result || !('output' in result)) throw new Error('The build gave no files');
  const file = (name: string): string => {
    const found = result.output.find(({ fileName }) => fileName === name);
    if (!found) throw new Error(`${name} is missing from the build`);
    return found.type === 'chunk' ? found.code : String(found.source);
  };
  embed = fillEmbed(readFileSync(join(root, 'webflow/embed.html'), 'utf8'), file('kiln-estimator.css'), file('kiln-estimator.js'));
}, 30_000);

describe('the embed for Webflow', () => {
  it('fits one Code Embed', () => {
    expect(embed.length).toBeGreaterThan(10_000);
    expect(embed.length).toBeLessThanOrEqual(EMBED_LIMIT);
  });

  it('is one style block and one script block, without the instructions', () => {
    expect(embed.startsWith('<style>')).toBe(true);
    expect(embed.trimEnd().endsWith('</script>')).toBe(true);
    expect(embed.match(/<\/?(style|script)>/g)).toEqual(['<style>', '</style>', '<script>', '</script>']);
    expect(embed).not.toContain('<!--');
  });

  it('carries no address of another server', () => {
    expect((embed.match(/https?:\/\/[^\s"'`)]+/g) ?? []).filter((address) => !address.startsWith('http://www.w3.org/'))).toEqual([]);
  });
});
