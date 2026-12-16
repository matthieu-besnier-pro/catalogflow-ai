import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const BLOCKED_EXT = /\.(pdf|svg|tiff|bmp|ico|gif)(\?.*)?$/i;

// Recherche d'images via DuckDuckGo — renvoie URL + vignette (sans télécharger les octets, donc rapide)
async function ddgImages(query) {
  try {
    const tokenRes = await fetch(`https://duckduckgo.com/?q=${encodeURIComponent(query)}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000)
    });
    if (!tokenRes.ok) return [];
    const vqd = (await tokenRes.text()).match(/vqd=["']?([\d-]+)["']?/);
    if (!vqd) return [];
    const imgRes = await fetch(
      `https://duckduckgo.com/i.js?q=${encodeURIComponent(query)}&vqd=${vqd[1]}&o=json&p=1&l=fr-fr`,
      { headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://duckduckgo.com/' }, signal: AbortSignal.timeout(8000) }
    );
    if (!imgRes.ok) return [];
    const data = await imgRes.json();
    return (data?.results || []).map(r => ({
      url: r.image,
      thumbnail: r.thumbnail || r.image,
      title: r.title || '',
      source: r.source || '',
      width: r.width || 0,
      height: r.height || 0
    })).filter(r => r.url && !BLOCKED_EXT.test(String(r.url).split('?')[0]));
  } catch {
    return [];
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Non autorisé' }, { status: 401 });

    const { reference, fournisseur, query } = await req.json();
    const ref = String(reference || '').trim();
    const marque = String(fournisseur || '').trim();
    const custom = String(query || '').trim();

    const base = custom || [marque, ref].filter(Boolean).join(' ');
    if (!base) return Response.json({ error: 'Indiquez une recherche.' }, { status: 400 });

    // Deux requêtes : priorité aux packshots détourés, puis recherche large
    const [cut, wide] = await Promise.all([
      ddgImages(`${base} png fond blanc détouré produit`),
      ddgImages(base)
    ]);

    // Fusionne en dédoublonnant, détourés (png) d'abord
    const seen = new Set();
    const merged = [];
    for (const r of [...cut, ...wide]) {
      if (seen.has(r.url)) continue;
      seen.add(r.url);
      merged.push({ ...r, cutout: /\.png(\?|$)/i.test(r.url) });
    }
    merged.sort((a, b) => (Number(b.cutout) - Number(a.cutout)));

    return Response.json({ success: true, query: base, results: merged.slice(0, 30) });
  } catch (error) {
    return Response.json({ error: error.message || 'Échec de la recherche d’images' }, { status: 500 });
  }
});
