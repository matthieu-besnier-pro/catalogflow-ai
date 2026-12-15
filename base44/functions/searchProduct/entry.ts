import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

const SUPPORTED_IMG_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const BLOCKED_EXT = /\.(avif|pdf|svg|tiff|bmp|ico|gif)(\?.*)?$/i;

async function validateImageUrl(url) {
  if (!url || typeof url !== 'string') return { valid: false, cutout: false };
  if (BLOCKED_EXT.test(url.split('?')[0])) return { valid: false, cutout: false };
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Range': 'bytes=0-2047' },
      signal: AbortSignal.timeout(7000)
    });
    if (!res.ok) return { valid: false, cutout: false };
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim();
    await res.body?.cancel();
    if (!SUPPORTED_IMG_MIME.includes(ct)) return { valid: false, cutout: false };
    // PNG = souvent détouré / fond transparent
    const cutout = ct === 'image/png' || url.toLowerCase().split('?')[0].endsWith('.png');
    return { valid: true, cutout };
  } catch {
    return { valid: false, cutout: false };
  }
}

// Choisit la meilleure image d'une liste : préfère les PNG détourés / fond blanc
async function pickBestImage(urls) {
  const tested = [];
  for (const u of urls.slice(0, 12)) {
    const r = await validateImageUrl(u);
    if (r.valid) tested.push({ url: u, cutout: r.cutout });
  }
  const cut = tested.find(t => t.cutout);
  if (cut) return cut.url;
  return tested.length ? tested[0].url : '';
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
    const cutoutQuery = `${baseQuery} png fond blanc détouré produit`;

    const prompt = `Tu es un expert en identification de produits commerciaux (secteur agricole / matériel).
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
- photo_url : URL directe d'une image produit officielle. PRIORITÉ ABSOLUE à une image PNG détourée sur fond blanc/transparent (packshot officiel du fabricant). Sinon, une photo produit nette sur fond clair.
- source_info : URL de la fiche produit trouvée`;

    const [enrichment, ddgUrls] = await Promise.all([
      base44.asServiceRole.integrations.Core.InvokeLLM({
        model: 'gemini_3_1_pro',
        add_context_from_internet: true,
        prompt,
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
      fetchDuckDuckGoImages([cutoutQuery, baseQuery, [marqueIn, ...refVariants.slice(0, 2)].join(' ')])
    ]);

    // Choix de l'image : on préfère un PNG détouré / fond blanc.
    // 1) si le LLM propose un PNG détouré valide, on le garde ;
    // 2) sinon on cherche le meilleur détouré parmi DDG ;
    // 3) sinon on retombe sur l'URL LLM valide, puis la 1re image DDG valide.
    let photoUrl = '';
    const llm = enrichment.photo_url ? await validateImageUrl(enrichment.photo_url) : { valid: false, cutout: false };
    if (llm.valid && llm.cutout) {
      photoUrl = enrichment.photo_url;
    } else {
      photoUrl = await pickBestImage(ddgUrls);
      if (!photoUrl && llm.valid) photoUrl = enrichment.photo_url;
    }

    const photoDataUrl = photoUrl ? await toDataUrl(photoUrl) : null;

    // ── Comptage de la consommation IA (tokens estimés + nb recherches) ──
    // Estimation : ~1 token pour 4 caractères (prompt + réponse) + surcoût contexte internet.
    const estTokens = Math.round((prompt.length + JSON.stringify(enrichment || {}).length) / 4) + 400;
    try {
      const email = (user.email || '').toLowerCase();
      if (email) {
        const existing = await base44.asServiceRole.entities.UserProfile.filter({ user_email: email });
        if (existing && existing.length) {
          const prof = existing[0];
          await base44.asServiceRole.entities.UserProfile.update(prof.id, {
            ai_searches: (prof.ai_searches || 0) + 1,
            ai_tokens: (prof.ai_tokens || 0) + estTokens
          });
        } else {
          await base44.asServiceRole.entities.UserProfile.create({
            user_email: email, filiales: [], ai_searches: 1, ai_tokens: estTokens
          });
        }
      }
    } catch (_) { /* le comptage ne doit jamais bloquer la recherche */ }

    return Response.json({
      success: true,
      reference: ref,
      tokensEstimated: estTokens,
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
