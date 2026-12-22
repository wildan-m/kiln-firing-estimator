import { html, type Html } from '../html.ts';

interface Page {
  title: string;
  description?: string;
  style: 'site' | 'office';
  head?: Html;
  body: Html;
}

export const renderPage = ({ title, description, style, head, body }: Page): string => html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
${description && html`<meta name="description" content="${description}">`}
<link rel="icon" href="/preview/client/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="/preview/client/${style}.css">
${head}
</head>
<body>
${body}
</body>
</html>
`.markup;
