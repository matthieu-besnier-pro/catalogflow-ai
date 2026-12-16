import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

// Héberge une image (data URL) sur Base44 pour la rendre durable
async function hostDataUrl(core, dataUrl) {
  try {
    const m = /^data:([^;]+);base64,(.+)$/.exec(String(dataUrl || ''));
    if (!m) return '';
    const ct = m[1];
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (bytes.length > 6_000_000) return '';
    const ext = (ct.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
    const file = new File([bytes], `produit.${ext}`, { type: ct });
    const up = await core.UploadFile({ file });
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

    const body = await req.json();
    const reference = String(body.reference || '').trim();
    if (!reference) return Response.json({ error: 'Référence requise' }, { status: 400 });

    const marque = String(body.marque || '').trim();
    const ref_key = norm(reference);
    const marque_key = norm(marque);

    // Si une image est fournie en data URL (import local), on l'héberge
    let photo_file_url = String(body.photo_file_url || '').trim();
    if (!photo_file_url && body.photo_data_url) {
      photo_file_url = await hostDataUrl(base44.asServiceRole.integrations.Core, body.photo_data_url);
    }

    const patch = {
      reference, ref_key, marque, marque_key,
      designation: String(body.designation || '').trim(),
      caracteristiques: String(body.caracteristiques || '').trim(),
      categorie: String(body.categorie || '').trim(),
      source_info: String(body.source_info || '').trim(),
      origin: body.origin === 'ia' ? 'ia' : 'manuel',
      last_used_by: (user.email || '').toLowerCase()
    };
    if (typeof body.prix === 'number') patch.prix = body.prix;
    if (body.photo_url) patch.photo_url = String(body.photo_url).trim();
    if (photo_file_url) patch.photo_file_url = photo_file_url;
    if (typeof body.photo_validee === 'boolean') patch.photo_validee = body.photo_validee;

    // Upsert : même référence + même marque
    const sameRef = await base44.asServiceRole.entities.ProductRef.filter({ ref_key });
    const existing = (sameRef || []).find(p => (p.marque_key || '') === marque_key)
      || (marque_key ? null : (sameRef || [])[0]);

    let saved;
    if (existing) {
      // On n'écrase pas une info existante avec du vide
      const clean = {};
      for (const [k, v] of Object.entries(patch)) {
        if (v === '' || v === undefined || v === null) continue;
        clean[k] = v;
      }
      saved = await base44.asServiceRole.entities.ProductRef.update(existing.id, {
        ...clean, uses: (existing.uses || 0) + 1
      });
    } else {
      saved = await base44.asServiceRole.entities.ProductRef.create({ ...patch, uses: 1 });
    }

    return Response.json({ success: true, id: saved?.id, photo_file_url });
  } catch (error) {
    return Response.json({ error: error.message || 'Échec de l’enregistrement' }, { status: 500 });
  }
});
