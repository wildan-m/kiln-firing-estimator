/** Shows the text message in the page, because a computer has no messages app to open it in. */
const frame = document.querySelector('iframe');
const panel = document.querySelector('#message');

function listen(): void {
  frame?.contentDocument?.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="sms:"]');
    if (!link || !panel) return;
    event.preventDefault();
    const [number = '', query = ''] = link.href.slice(4).split(/[?&](.*)/s);
    const heading = document.createElement('h2');
    heading.textContent = `Text message to ${decodeURIComponent(number).replace(/^(\+1)(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3 $4')}`;
    const bubble = document.createElement('blockquote');
    bubble.textContent = new URLSearchParams(query.replace(/^&/, '')).get('body');
    panel.replaceChildren(heading, bubble);
  });
}

frame?.addEventListener('load', listen);
listen();
