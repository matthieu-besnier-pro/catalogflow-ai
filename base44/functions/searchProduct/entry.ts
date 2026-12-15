import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const SUPPORTED_IMG_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const BLOCKED_EXT = /\.(avif|pdf|svg|tiff|bmp|ico|gif)(\?.*)?$/i;

async function validateImageUrl(url) {
  if (!url || typeof url !== 'string') return { valid: false };
  if (BLOCKED_EXT.test(url.split('?')[0])) return { valid: false };
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-2047' },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return { valid: false };
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim();
    await res.body?.cancel();
    if (!SUPPORTED_IMG_MIME.includes(ct)) return { valid: false };
    return { valid: true };
  } catch {
    return { valid: false };
  }
}

function generateRefVariants(reference) {
  const variants = new Set([reference]);
  variants.add(reference.replace(/[A-Z]{1,3}$/, ''));
  variants.add(reference.replace(/[-_][A-Z0-9]+$/, ''));
  const parts = reference.match(/[A-Za-z]+|[0-9]+/g) || [];
  if (parts.length >= 2) variants.add(parts.join(' '));
  return [...variants].filter(v => v && v.length >= 3);
}

async function fetchDuckDuckGoImages(queries) {
  const allUrls = [];
  for (const query of queries.slice(0, 3)) {
    try {
      const tokenRes = await fetch(`https://duckduckgo.com/?q=${encodeURIComponent(query)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000)
      });
      if (!tokenRes.ok) continue;
      const tokenHtml = await tokenRes.text();
      const vqdMatch = tokenHtml.match(/vqd=["']?([\d-]+)["']?/);
      if (!vqdMatch) continue;
      const imgRes = await fetch(
        `https://duckduckgo.com/i.js?q=${encodeURIComponent(query)}&vqd=${vqdMatch[1]}&o=json&p=1&l=fr-fr`,
        { headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://duckduckgo.com/' }, signal: AbortSignal.timeout(8000) }
      );
      if (!imgRes.ok) continue;
      const data = await imgRes.json();
      allUrls.push(...(data?.results || []).slice(0, 12).map(r => r.image).filter(Boolean));
      if (allUrls.length >= 20) break;
    } catch { continue; }
  }
  return [...new Set(allUrls)];
}

// Télécharge une image et la convertit en data URL (base64) — évite le "canvas tainting" à l'export.
async function toDataUrl(url) {
  try {
    let fetchUrl = url;
    if (fetchUrl.includes('images.agrizone.net')) fetchUrl = fetchUrl.split('?')[0];
    const res = await fetch(fetchUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(9000) });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    const buf = new Uint8Array(await res.arrayBuffer());
    if (!buf.length || buf.length > 4_000_000) return null; // garde-fou taille
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < buf.length; i += chunk) {
      binary += String.fromCharCode.apply(null, buf.subarray(i, i + chunk));
    }
    return `data:${ct};base64,${btoa(binary)}`;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Non autorisé' }, { status: 401 });

    const { reference, fournisseur } = await req.json();
    const ref = String(reference || '').trim();
    if (!ref) return Response.json({ error: 'Référence requise' }, { status: 400 });
    const marqueIn = String(fournisseur || '').trim();

    const refVariants = generateRefVariants(ref);
    const baseQuery = [marqueIn, ref].filter(Boolean).join(' ');

    const [enrichment, ddgUrls] = await Promise.all([
      base44.asServiceRole.integrations.Core.InvokeLLM({
        model: 'gemini_3_1_pro',
        add_context_from_internet: true,
        prompt: `Tu es un expert en identification de produits commerciaux (secteur agricole / matériel).
Identifie précisément ce produit et renvoie des informations prêtes pour une fiche promo.

- Référence : ${ref}
- Fournisseur / marque : ${marqueIn || 'à identifier'}
${refVariants.length > 1 ? `- Variantes de référence : ${refVariants.slice(1, 4).join(', ')}` : ''}

Renvoie :
- marque : la marque exacte
- designation : nom commercial court du produit (ex: "Poste à souder Progys")
- caracteristiques : 2 à 4 caractéristiques techniques clés, séparées par " • " (ex: "200 A PFC • MMA et TIG Lift • Acier, fonte et inox"). Court, sans phrase.
- categorie : catégorie produit
- prix : prix public indicatif HT en nombre si tu le trouves de façon fiable, sinon null
- photo_url : URL directe d'une image produit officielle (PNG/JPG), de préférence sur fond blanc
- source_info : URL de la fiche produit trouvée`,
        response_json_schema: {
          type: 'object',
          properties: {
            marque: { type: 'string' },
            designation: { type: 'string' },
            caracteristiques: { type: 'string' },
            categorie: { type: 'string' },
            prix: { type: ['number', 'null'] },
            photo_url: { type: 'string' },
            source_info: { type: 'string' }
          }
        }
      }),
      fetchDuckDuckGoImages([baseQuery, [marqueIn, ...refVariants.slice(0, 2)].join(' ')])
    ]);

    // Choix de l'image : URL du LLM d'abord, sinon 1re image DDG valide
    let photoUrl = '';
    if (enrichment.photo_url && (await validateImageUrl(enrichment.photo_url)).valid) {
      photoUrl = enrichment.photo_url;
    } else {
      for (const u of ddgUrls.slice(0, 10)) {
        if ((await validateImageUrl(u)).valid) { photoUrl = u; break; }
      }
    }

    const photoDataUrl = photoUrl ? await toDataUrl(photoUrl) : null;

    return Response.json({
      success: true,
      reference: ref,
      marque: enrichment.marque || marqueIn || '',
      designation: enrichment.designation || '',
      caracteristiques: enrichment.caracteristiques || '',
      categorie: enrichment.categorie || '',
      prix: typeof enrichment.prix === 'number' ? enrichment.prix : null,
      photoUrl,
      photoDataUrl,
      source_info: enrichment.source_info || ''
    });
  } catch (error) {
    return Response.json({ error: error.message || 'Échec de la recherche' }, { status: 500 });
  }
});
