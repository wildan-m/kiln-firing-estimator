import { writeEmbed } from './make-embed.ts';

/** One Webflow Code Embed holds up to 50,000 characters: https://webflow.com/updates/increased-custom-code-character-limit */
const EMBED_LIMIT = 50_000;

const size = writeEmbed().length;
const share = ((size / EMBED_LIMIT) * 100).toFixed(1);
console.log(`dist/embed.html: ${size} of ${EMBED_LIMIT} characters (${share}%), ${EMBED_LIMIT - size} left`);
if (size > EMBED_LIMIT) {
  console.error('Too long for one Webflow Code Embed.');
  process.exitCode = 1;
}
