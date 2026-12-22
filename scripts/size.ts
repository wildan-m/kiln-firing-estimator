import { EMBED_LIMIT, writeEmbed } from './make-embed.ts';

const size = writeEmbed().length;
const share = ((size / EMBED_LIMIT) * 100).toFixed(1);
console.log(`dist/embed.html: ${size} of ${EMBED_LIMIT} characters (${share}%), ${EMBED_LIMIT - size} left`);
if (size > EMBED_LIMIT) {
  console.error('Too long for one Webflow Code Embed.');
  process.exitCode = 1;
}
