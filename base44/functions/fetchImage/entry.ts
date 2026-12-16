import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

// Convertit une image distante en data URL (base64).
// Indispensable : une image externe dessinée dans le canvas le "souille" et bloque l'export PNG.
async function toDataUrl(url) {
  let fetchUrl = String(url || '').trim();
  if (!/^https?:\/\//i.test(fetchUrl)) return { error: 'URL invalide (doit commencer par http ou https).' };
  // Agrizone sert ses images en avif via ?f=avif → on prend le format natif
  if (fetchUrl.includes('images.agrizone.net')) fetchUrl = fetchUrl.split('?')[0];
  try {
    const res = await fetch(fetchUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) return { error: `Image inaccessible (code ${res.status}).` };
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim();
    if (!ct.startsWith('image/')) return { error: "Ce lien ne pointe pas vers une image." };
    const buf = new Uint8Array(await res.arrayBuffer());
    if (!buf.length) return { error: 'Image vide.' };
    if (buf.length > 6_000_000) return { error: 'Image trop lourde (plus de 6 Mo).' };
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) {
      binary += String.fromCharCode.apply(null, buf.subarray(i, i + chunk));
    }
    return { dataUrl: `data:${ct};base64,${btoa(binary)}`, contentType: ct, bytes: buf.length };
  } catch (e) {
    return { error: "Impossible de récupérer l'image (site injoignable ou trop lent)." };
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Non autorisé' }, { status: 401 });

    const { url } = await req.json();
    const out = await toDataUrl(url);
    if (out.error) return Response.json({ error: out.error }, { status: 400 });
    return Response.json({ success: true, ...out });
  } catch (error) {
    return Response.json({ error: error.message || 'Échec' }, { status: 500 });
  }
});
