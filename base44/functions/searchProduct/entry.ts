import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { buildUsage } from '../../shared/aiTokens.ts';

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

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

// Héberge une image (data URL) sur Base44 pour la conserver durablement dans le référentiel
async function hostDataUrl(core, dataUrl) {
  try {
    const m = /^data:([^;]+);base64,(.+)$/.exec(String(dataUrl || ''));
    if (!m) return '';
    const ct = m[1];
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const ext = (ct.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
    const up = await core.UploadFile({ file: new File([bytes], `produit.${ext}`, { type: ct }) });
    return up?.file_url || '';
  } catch {
    return '';
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Non autorisé' }, { status: 401 });

    const { reference, fournisseur, filiale, force } = await req.json();
    const ref = String(reference || '').trim();
    if (!ref) return Response.json({ error: 'Référence requise' }, { status: 400 });
    const marqueIn = String(fournisseur || '').trim();
    const filialeName = String(filiale || '').trim();
    const ref_key = norm(ref);
    const marque_key = norm(marqueIn);

    // ── Journal de consommation IA (source des statistiques par utilisateur et par filiale) ──
    const logUsage = async (usage: Record<string, any>) => {
      try {
        await base44.asServiceRole.entities.AiUsage.create({
          user_email: (user.email || '').toLowerCase(),
          user_name: user.full_name || '',
          filiale: filialeName,
          action: 'recherche',
          reference: ref,
          model: usage.from_ref ? '' : 'gemini_3_1_pro',
          from_ref: !!usage.from_ref,
          tokens_input: usage.tokens_input || 0,
          tokens_context: usage.tokens_context || 0,
          tokens_output: usage.tokens_output || 0,
          tokens_total: usage.tokens_total || 0
        });
      } catch (_) { /* le comptage ne doit jamais bloquer la recherche */ }
    };

    // ── Étape 0 : référentiel — si le produit a déjà été cherché, aucune IA n'est consommée ──
    if (!force) {
      try {
        const sameRef = await base44.asServiceRole.entities.ProductRef.filter({ ref_key });
        const hit = (sameRef || []).find(p => (p.marque_key || '') === marque_key)
          || (marque_key ? null : (sameRef || [])[0]);
        if (hit && hit.designation) {
          const srcPhoto = hit.photo_file_url || hit.photo_url || '';
          const dataUrl = srcPhoto ? await toDataUrl(srcPhoto) : null;
          try {
            await base44.asServiceRole.entities.ProductRef.update(hit.id, {
              uses: (hit.uses || 0) + 1, last_used_by: (user.email || '').toLowerCase()
            });
          } catch (_) { /* non bloquant */ }
          await logUsage({ from_ref: true });
          return Response.json({
            success: true,
            fromRef: true,
            refId: hit.id,
            photoValidee: !!hit.photo_validee,
            reference: ref,
            tokensEstimated: 0,
            marque: hit.marque || marqueIn || '',
            designation: hit.designation || '',
            caracteristiques: hit.caracteristiques || '',
            categorie: hit.categorie || '',
            prix: typeof hit.prix === 'number' ? hit.prix : null,
            photoUrl: srcPhoto,
            photoDataUrl: dataUrl,
            source_info: hit.source_info || ''
          });
        }
      } catch (_) { /* si le référentiel est indisponible, on passe à l'IA */ }
    }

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

    // ── Comptage exact des tokens : prompt envoyé + contexte web + réponse reçue ──
    const usage = buildUsage(prompt, enrichment, true);
    await logUsage(usage);

    try {
      const email = (user.email || '').toLowerCase();
      if (email) {
        const existing = await base44.asServiceRole.entities.UserProfile.filter({ user_email: email });
        if (existing && existing.length) {
          const prof = existing[0];
          await base44.asServiceRole.entities.UserProfile.update(prof.id, {
            ai_searches: (prof.ai_searches || 0) + 1,
            ai_tokens: (prof.ai_tokens || 0) + usage.tokens_total
          });
        } else {
          await base44.asServiceRole.entities.UserProfile.create({
            user_email: email, filiales: [], ai_searches: 1, ai_tokens: usage.tokens_total
          });
        }
      }
    } catch (_) { /* le comptage ne doit jamais bloquer la recherche */ }

    // ── Archivage dans le référentiel produits (réutilisable sans IA) ──
    let refId = null;
    try {
      const photoHosted = photoDataUrl
        ? await hostDataUrl(base44.asServiceRole.integrations.Core, photoDataUrl)
        : '';
      const record = {
        reference: ref, ref_key,
        marque: enrichment.marque || marqueIn || '', marque_key: norm(enrichment.marque || marqueIn || ''),
        designation: enrichment.designation || '',
        caracteristiques: enrichment.caracteristiques || '',
        categorie: enrichment.categorie || '',
        photo_url: photoUrl || '',
        photo_file_url: photoHosted,
        source_info: enrichment.source_info || '',
        origin: 'ia',
        photo_validee: false,
        last_used_by: (user.email || '').toLowerCase()
      };
      if (typeof enrichment.prix === 'number') record.prix = enrichment.prix;

      const sameRef = await base44.asServiceRole.entities.ProductRef.filter({ ref_key });
      const existing = (sameRef || []).find(p => (p.marque_key || '') === record.marque_key);
      if (existing) {
        // Ne jamais écraser une photo validée manuellement
        const patch = { ...record, uses: (existing.uses || 0) + 1 };
        if (existing.photo_validee) { delete patch.photo_url; delete patch.photo_file_url; delete patch.photo_validee; }
        const saved = await base44.asServiceRole.entities.ProductRef.update(existing.id, patch);
        refId = saved?.id || existing.id;
      } else {
        const saved = await base44.asServiceRole.entities.ProductRef.create({ ...record, uses: 1 });
        refId = saved?.id || null;
      }
    } catch (_) { /* l'archivage ne doit jamais bloquer la recherche */ }

    return Response.json({
      success: true,
      fromRef: false,
      refId,
      reference: ref,
      tokensEstimated: usage.tokens_total,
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