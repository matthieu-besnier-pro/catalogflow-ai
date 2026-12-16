import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { useViewAs } from '@/lib/ViewAsContext';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "@/components/ui/use-toast";
import { ArrowLeft, Loader2, ShieldCheck, User as UserIcon, Mail, Lock, Users as UsersIcon, UserPlus, Send, RefreshCw, Store, Link2, Copy, Check, Eye, BarChart3, Clock } from "lucide-react";
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { motion } from 'framer-motion';

const FILIALES = [
  'Gonnin Duris', 'Agri Montauban', 'Agri Santerre', 'Aprolia', 'Migaud', 'Sicloe', 'Socoteam'
];

function initials(name, email) {
  const base = (name || email || '?').trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export default function Users() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const { setViewAs } = useViewAs();
  const isAdmin = currentUser?.role === 'admin';
  const [savingId, setSavingId] = useState(null);

  // Invitation
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('user');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState('');

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim());

  // Lien d'invitation partageable
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkFiliales, setLinkFiliales] = useState([]);
  const [linkNote, setLinkNote] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedLink, setGeneratedLink] = useState('');
  const [copied, setCopied] = useState(false);

  const openLinkDialog = () => {
    setLinkFiliales([]); setLinkNote(''); setGeneratedLink(''); setCopied(false); setLinkOpen(true);
  };
  const toggleLinkFiliale = (f) =>
    setLinkFiliales((cur) => cur.includes(f) ? cur.filter(x => x !== f) : [...cur, f]);

  const genCode = () => {
    try { return crypto.randomUUID().replace(/-/g, '').slice(0, 14); }
    catch { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  };

  const generateLink = async () => {
    setGenerating(true);
    try {
      const code = genCode();
      await base44.entities.Invitation.create({
        code, role: 'user', filiales: linkFiliales, note: linkNote.trim(), used: false
      });
      const baseUrl = (appParams.appBaseUrl || window.location.origin).replace(/\/$/, '');
      setGeneratedLink(`${baseUrl}/invite?code=${code}`);
    } catch (err) {
      toast({ title: 'Lien non créé', description: err?.message || 'Réessayez.', variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(generatedLink); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { /* le champ reste sélectionnable manuellement */ }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviteError('');
    if (!emailValid) {
      setInviteError('Adresse e-mail invalide.');
      return;
    }
    setInviting(true);
    try {
      await base44.users.inviteUser(inviteEmail.trim(), inviteRole);
      toast({
        title: 'Invitation envoyée',
        description: `Un e-mail d'invitation a été envoyé à ${inviteEmail.trim()}.`,
      });
      setInviteOpen(false);
      setInviteEmail('');
      setInviteRole('user');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (err) {
      const msg = String(err?.message || '');
      setInviteError(
        /already|existe|registered|member/i.test(msg)
          ? 'Cette adresse correspond déjà à un utilisateur de l\'application.'
          : "Échec de l'envoi de l'invitation. Vérifiez l'adresse et réessayez."
      );
    } finally {
      setInviting(false);
    }
  };

  const { data: users = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.functions.invoke('manageAppUsers', { action: 'list' }).then(r => r.data.users || [])
  });

  // Profils (filiales attribuées + consommation IA)
  const { data: profiles = [] } = useQuery({
    queryKey: ['userProfiles'],
    queryFn: () => base44.entities.UserProfile.list('-updated_date', 500),
    enabled: isAdmin
  });
  const profByEmail = React.useMemo(() => {
    const m = {};
    for (const p of profiles) if (p.user_email) m[p.user_email.toLowerCase()] = p;
    return m;
  }, [profiles]);

  const [savingFiliale, setSavingFiliale] = useState(null);
  const toggleFiliale = async (email, filiale) => {
    const key = (email || '').toLowerCase();
    if (!key) return;
    setSavingFiliale(key + filiale);
    try {
      const prof = profByEmail[key];
      const cur = prof?.filiales || [];
      const next = cur.includes(filiale) ? cur.filter(f => f !== filiale) : [...cur, filiale];
      if (prof) await base44.entities.UserProfile.update(prof.id, { filiales: next });
      else await base44.entities.UserProfile.create({ user_email: key, filiales: next, ai_searches: 0, ai_tokens: 0 });
      queryClient.invalidateQueries({ queryKey: ['userProfiles'] });
    } catch (err) {
      toast({ title: 'Attribution impossible', description: err?.message || 'Réessayez.', variant: 'destructive' });
    } finally {
      setSavingFiliale(null);
    }
  };

  const changeRole = async (u, nextRole) => {
    if (u.role === nextRole) return;
    setSavingId(u.id);
    try {
      const res = await base44.functions.invoke('manageAppUsers', { action: 'updateRole', userId: u.id, role: nextRole });
      if (res.data?.error) throw new Error(res.data.error);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    } catch (err) {
      toast({
        title: 'Modification impossible',
        description: err?.response?.data?.error || err?.message || 'Réessayez dans un instant.',
        variant: 'destructive'
      });
    } finally {
      setSavingId(null);
    }
  };

  // Demandes d'accès en attente (personnes inscrites mais pas encore autorisées)
  const { data: requests = [] } = useQuery({
    queryKey: ['accessRequests'],
    queryFn: () => base44.entities.AccessRequest.list('-created_date', 100),
    enabled: isAdmin,
    retry: false,
  });
  const pending = (requests || []).filter(r => (r.statut || 'en_attente') === 'en_attente');
  const [handling, setHandling] = useState(null);

  const markHandled = async (id) => {
    setHandling(id);
    try {
      await base44.entities.AccessRequest.update(id, { statut: 'traitee' });
      queryClient.invalidateQueries({ queryKey: ['accessRequests'] });
    } catch (err) {
      toast({ title: 'Action impossible', description: err?.message || 'Réessayez.', variant: 'destructive' });
    } finally {
      setHandling(null);
    }
  };

  const roleBadge = (role) => role === 'admin'
    ? 'bg-primary/10 text-primary border-primary/20'
    : 'bg-slate-100 text-slate-600 border-slate-200';

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="font-bold text-lg">Utilisateurs</h1>
          </div>
          <div className="flex items-center gap-3">
            {!isLoading && !isError && (
              <Badge variant="outline" className="gap-1.5">
                <UsersIcon className="w-3.5 h-3.5" />
                {users.length} membre{users.length > 1 ? 's' : ''}
              </Badge>
            )}
            {isAdmin && (
              <Button variant="outline" className="gap-2" onClick={() => navigate('/statistiques')}>
                <BarChart3 className="w-4 h-4" />
                Statistiques IA
              </Button>
            )}
            {isAdmin && (
              <Button variant="outline" className="gap-2" onClick={openLinkDialog}>
                <Link2 className="w-4 h-4" />
                Lien d’invitation
              </Button>
            )}
            {isAdmin && (
              <Button className="gap-2" onClick={() => setInviteOpen(true)}>
                <UserPlus className="w-4 h-4" />
                Inviter
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        {/* Bandeau rôle courant */}
        <div className="mb-6 flex items-start gap-3 p-4 rounded-xl bg-muted/40 border border-border">
          <ShieldCheck className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? "Vous êtes administrateur : vous pouvez changer le rôle des membres. Les administrateurs ont accès à la gestion des utilisateurs."
              : "Vous consultez la liste des membres. Seuls les administrateurs peuvent modifier les rôles."}
          </p>
        </div>

        {/* Demandes d'accès en attente */}
        {isAdmin && pending.length > 0 && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 overflow-hidden">
            <div className="px-4 py-3 flex items-center gap-2 border-b border-amber-200">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <p className="text-sm font-semibold text-amber-900">
                {pending.length} demande{pending.length > 1 ? 's' : ''} d’accès en attente
              </p>
            </div>
            <div className="divide-y divide-amber-200">
              {pending.map((r) => (
                <div key={r.id} className="px-4 py-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-amber-200/60 text-amber-800 flex items-center justify-center text-xs font-semibold shrink-0">
                    {initials(r.full_name, r.email)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-amber-950 truncate">{r.full_name || r.email}</p>
                    <p className="text-xs text-amber-800/80 truncate">
                      {r.email}
                      {r.created_date && !isNaN(new Date(r.created_date).getTime()) && (
                        <> · {format(new Date(r.created_date), 'dd MMM yyyy', { locale: fr })}</>
                      )}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" className="h-8 text-xs shrink-0 bg-white"
                    disabled={handling === r.id} onClick={() => markHandled(r.id)}>
                    {handling === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Marquer traitée'}
                  </Button>
                </div>
              ))}
            </div>
            <p className="px-4 py-2.5 text-xs text-amber-800 bg-amber-100/60 border-t border-amber-200">
              Pour accorder réellement l’accès, autorisez la personne dans Base44 (gestion des utilisateurs de l’app).
              Une fois autorisée, elle entre directement dans l’outil à sa prochaine connexion.
            </p>
          </div>
        )}

        {/* Consommation IA globale */}
        {isAdmin && !isLoading && !isError && (
          <div className="mb-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><SearchIcon className="w-5 h-5" /></div>
              <div>
                <p className="text-2xl font-bold leading-none">{fmt(totals.searches)}</p>
                <p className="text-xs text-muted-foreground mt-1">Recherches IA (Fiche produit)</p>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center"><Zap className="w-5 h-5" /></div>
              <div>
                <p className="text-2xl font-bold leading-none">{fmt(totals.tokens)}</p>
                <p className="text-xs text-muted-foreground mt-1">Tokens estimés consommés</p>
              </div>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : isError ? (
          <div className="text-center py-20">
            <Lock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-2">
              {isAdmin ? 'Impossible de charger la liste' : 'Accès restreint'}
            </p>
            <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
              {isAdmin
                ? "Une erreur est survenue pendant le chargement des membres de l'application."
                : "La liste des utilisateurs n'est pas accessible avec votre compte. Demandez à un administrateur de vous donner les droits nécessaires."}
            </p>
            {isAdmin && (
              <Button variant="outline" onClick={() => refetch()} className="gap-2">
                <RefreshCw className="w-4 h-4" /> Réessayer
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {users.map((u, i) => {
              const isSelf = u.id === currentUser?.id;
              const isSaving = savingId === u.id;
              return (
                <motion.div
                  key={u.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <Card className="p-4 border-border">
                    <div className="flex items-center gap-4">
                      {/* Avatar */}
                      <div className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-sm shrink-0">
                        {initials(u.full_name, u.email)}
                      </div>

                      {/* Infos */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold truncate">
                            {u.full_name || u.email || 'Utilisateur'}
                          </p>
                          {isSelf && (
                            <span className="text-[10px] uppercase tracking-wide text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                              vous
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-0.5">
                          {u.email && (
                            <span className="flex items-center gap-1 truncate">
                              <Mail className="w-3 h-3" /> {u.email}
                            </span>
                          )}
                          {u.created_date && !isNaN(new Date(u.created_date).getTime()) && (
                            <span>
                              Ajouté le {format(new Date(u.created_date), 'dd MMM yyyy', { locale: fr })}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Voir en tant que */}
                      {isAdmin && !isSelf && (
                        <Button
                          variant="outline" size="sm"
                          className="shrink-0 h-9 gap-1.5 text-xs"
                          title={`Voir l'application comme ${u.full_name || u.email}`}
                          onClick={() => {
                            setViewAs({ email: u.email, full_name: u.full_name, role: u.role || 'user' });
                            navigate('/fiche-produit');
                          }}
                        >
                          <Eye className="w-3.5 h-3.5" /> Voir en tant que
                        </Button>
                      )}

                      {/* Rôle */}
                      <div className="shrink-0">
                        {isAdmin && !isSelf ? (
                          isSaving ? (
                            <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                          ) : (
                            <select
                              value={u.role || 'user'}
                              onChange={(e) => changeRole(u, e.target.value)}
                              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
                              aria-label={`Rôle de ${u.full_name || u.email}`}
                            >
                              <option value="user">Utilisateur</option>
                              <option value="admin">Administrateur</option>
                            </select>
                          )
                        ) : (
                          <Badge variant="outline" className={roleBadge(u.role)}>
                            {u.role === 'admin' ? (
                              <><ShieldCheck className="w-3 h-3 mr-1" /> Administrateur</>
                            ) : (
                              <><UserIcon className="w-3 h-3 mr-1" /> Utilisateur</>
                            )}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Filiales attribuées */}
                    <div className="mt-3 pt-3 border-t border-border flex flex-wrap items-center gap-x-4 gap-y-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Store className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        {((profByEmail[(u.email || '').toLowerCase()]?.filiales || []).length === 0) && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200"
                            title="Aucune restriction : l'utilisateur a accès à toutes les filiales">
                            Toutes
                          </span>
                        )}
                        {FILIALES.map((f) => {
                          const key = (u.email || '').toLowerCase();
                          const on = (profByEmail[key]?.filiales || []).includes(f);
                          const busy = savingFiliale === key + f;
                          return (
                            <button key={f} type="button" disabled={!isAdmin || busy}
                              onClick={() => toggleFiliale(u.email, f)}
                              className={`text-xs px-2 py-0.5 rounded-full border transition ${on ? 'bg-primary/10 text-primary border-primary/30' : 'bg-transparent text-muted-foreground border-border'} ${isAdmin ? 'hover:border-primary/50 cursor-pointer' : 'cursor-default'} disabled:opacity-50`}>
                              {busy ? '…' : f}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* Fenêtre d'invitation */}
      <Dialog open={inviteOpen} onOpenChange={(o) => { if (!inviting) setInviteOpen(o); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </span>
              Inviter un utilisateur
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleInvite} className="space-y-4 pt-1">
            <p className="text-sm text-muted-foreground">
              La personne recevra un e-mail d'invitation avec un lien pour activer son accès à CatalogFlow AI.
            </p>

            {inviteError && (
              <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{inviteError}</div>
            )}

            <div className="space-y-2">
              <Label htmlFor="invite-email">Adresse e-mail</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="invite-email"
                  type="email"
                  autoFocus
                  placeholder="collegue@entreprise.fr"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="pl-10 h-11"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="invite-role">Rôle</Label>
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value)}
                className="w-full h-11 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
              >
                <option value="user">Utilisateur</option>
                <option value="admin">Administrateur</option>
              </select>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)} disabled={inviting}>
                Annuler
              </Button>
              <Button type="submit" className="gap-2" disabled={inviting || !emailValid}>
                {inviting ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Envoi…</>
                ) : (
                  <><Send className="w-4 h-4" /> Envoyer l'invitation</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Fenêtre : lien d'invitation partageable */}
      <Dialog open={linkOpen} onOpenChange={setLinkOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Link2 className="w-5 h-5" />
              </span>
              Lien d’invitation
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-1">
            <p className="text-sm text-muted-foreground">
              Générez un lien à envoyer (WhatsApp, SMS, e-mail). La personne crée son compte et accède
              directement à la Fiche produit, avec les filiales choisies.
            </p>

            <div className="space-y-2">
              <Label className="text-sm">Filiales attribuées</Label>
              <div className="flex flex-wrap gap-1.5">
                {FILIALES.map((f) => (
                  <button key={f} type="button" onClick={() => toggleLinkFiliale(f)}
                    className={`text-xs px-2.5 py-1 rounded-full border transition ${linkFiliales.includes(f) ? 'bg-primary/10 text-primary border-primary/30' : 'bg-transparent text-muted-foreground border-border hover:border-primary/40'}`}>
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="link-note" className="text-sm">Note <span className="text-muted-foreground font-normal">(facultatif)</span></Label>
              <Input id="link-note" placeholder="ex : Jean, magasin Aprolia" value={linkNote} onChange={e => setLinkNote(e.target.value)} className="h-11" />
            </div>

            {generatedLink ? (
              <div className="space-y-2">
                <Label className="text-sm text-emerald-700">Lien prêt — copiez-le et envoyez-le</Label>
                <div className="flex gap-2">
                  <Input readOnly value={generatedLink} onFocus={(e) => e.target.select()} className="h-11 font-mono text-xs" />
                  <Button type="button" onClick={copyLink} className="h-11 shrink-0 gap-2">
                    {copied ? <><Check className="w-4 h-4" /> Copié</> : <><Copy className="w-4 h-4" /> Copier</>}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Ce lien est à usage unique.</p>
              </div>
            ) : null}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setLinkOpen(false)}>Fermer</Button>
            <Button type="button" className="gap-2" onClick={generateLink} disabled={generating}>
              {generating ? <><Loader2 className="w-4 h-4 animate-spin" /> Génération…</>
                : <><Link2 className="w-4 h-4" /> {generatedLink ? 'Nouveau lien' : 'Générer le lien'}</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}