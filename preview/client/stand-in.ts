/**
 * Preview only. Booking addresses end in the reserved domain .test, which no browser can open.
 * A click on one goes to the local stand-in at /booking with the same query string.
 */
document.addEventListener('click', (event) => {
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (!link?.hostname.endsWith('.test')) return;
  event.preventDefault();
  location.href = `/booking${link.search}`;
});
