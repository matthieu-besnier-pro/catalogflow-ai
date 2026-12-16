import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Enregistre une demande d'accès à l'application.
// Tolérant à l'authentification : une personne inscrite mais pas encore
// autorisée ne peut pas toujours appeler auth.me(), on accepte alors
// l'e-mail transmis par le client.
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    let me = null;
    try { me = await base44.auth.me(); } catch (_) { me = null; }

    const body = await req.json().catch(() => ({}));
    const email = String(me?.email || body.email || '').trim().toLowerCase();
    const full_name = String(me?.full_name || body.full_name || '').trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return Response.json({ error: 'E-mail invalide' }, { status: 400 });
    }

    const existing = await base44.asServiceRole.entities.AccessRequest.filter({ email_key: email });
    if (existing && existing.length) {
      const cur = existing[0];
      // On ne ré-ouvre pas une demande déjà traitée, on la laisse telle quelle
      if (cur.statut !== 'en_attente' && cur.statut !== 'traitee') {
        await base44.asServiceRole.entities.AccessRequest.update(cur.id, { statut: 'en_attente' });
      }
      return Response.json({ ok: true, already: true, statut: cur.statut || 'en_attente' });
    }

    await base44.asServiceRole.entities.AccessRequest.create({
      email, email_key: email, full_name, statut: 'en_attente'
    });
    return Response.json({ ok: true, already: false, statut: 'en_attente' });
  } catch (error) {
    return Response.json({ error: error.message || 'Échec' }, { status: 500 });
  }
});
