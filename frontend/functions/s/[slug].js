// Share links look like https://gigglesmail.com/s/<card>. WhatsApp and Facebook cannot run the React app, so this
// forwards the request to the API, which answers with the preview (title and picture) for them and sends people on to the card.
// To point at another API, set API_ORIGIN in Cloudflare Pages, Settings, Variables.
export async function onRequest({ request, params, env }) {
  const origin = String(env.API_ORIGIN || 'https://api.gigglesmail.com').replace(/\/+$/, '');
  const slug = encodeURIComponent(String(params.slug || ''));
  const to = new URL(request.url).searchParams.get('to');   // a personal link, ?to=Name
  const upstream = await fetch(`${origin}/s/${slug}${to ? `?to=${encodeURIComponent(to.slice(0, 40))}` : ''}`, {
    headers: { 'User-Agent': request.headers.get('User-Agent') || '', Accept: request.headers.get('Accept') || '*/*' },
    redirect: 'manual',
  });
  const headers = new Headers();
  for (const name of ['Content-Type', 'Cache-Control', 'Location']) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
