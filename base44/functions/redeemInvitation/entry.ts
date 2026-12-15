import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Non autorisé' }, { status: 401 });

    const { code } = await req.json();
    const clean = String(code || '').trim();
    if (!clean) return Response.json({ error: 'Code manquant' }, { status: 400 });

    const invs = await base44.asServiceRole.entities.Invitation.filter({ code: clean });
    const inv = invs && invs[0];
    if (!inv) return Response.json({ error: 'Invitation introuvable ou expirée.' }, { status: 404 });
    if (inv.used) return Response.json({ error: 'Cette invitation a déjà été utilisée.' }, { status: 410 });

    const email = (user.email || '').toLowerCase();
    const filiales = Array.isArray(inv.filiales) ? inv.filiales : [];

    // Upsert du profil utilisateur avec les filiales de l'invitation
    const existing = await base44.asServiceRole.entities.UserProfile.filter({ user_email: email });
    if (existing && existing.length) {
      const prof = existing[0];
      const merged = Array.from(new Set([...(prof.filiales || []), ...filiales]));
      await base44.asServiceRole.entities.UserProfile.update(prof.id, { filiales: merged });
    } else {
      await base44.asServiceRole.entities.UserProfile.create({
        user_email: email, filiales, ai_searches: 0, ai_tokens: 0
      });
    }

    // Marque l'invitation comme utilisée
    await base44.asServiceRole.entities.Invitation.update(inv.id, { used: true, used_by: email });

    return Response.json({ ok: true, filiales });
  } catch (error) {
    return Response.json({ error: error.message || 'Échec' }, { status: 500 });
  }
});
