// A built file that no longer exists (from an older deploy) must answer 404, not the home page.
// Answering with the home page is what produces "Failed to load module script ... text/html".
export async function onRequest({ next }) {
  const res = await next();
  if ((res.headers.get('Content-Type') || '').includes('text/html')) {
    return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
  }
  return res;
}
