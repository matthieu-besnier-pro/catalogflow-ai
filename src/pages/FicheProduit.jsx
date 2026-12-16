import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft, Loader2, Search, Store, Image as ImageIcon, Download, Printer,
  CheckCircle2, Percent, Layers, FileText, Database, Sparkles
} from "lucide-react";
import PhotoPicker from "@/components/fiche/PhotoPicker";
import { useEffectiveUser } from "@/lib/ViewAsContext";

const FILIALES = [
  'Gonnin Duris', 'Agri Montauban', 'Agri Santerre', 'Aprolia', 'Migaud', 'Sicloe', 'Socoteam'
];

const EMPTY = {
  filiale: 0, dates: '', brand: '', ref: '', title: '', spec: '',
  old: '', price: '', tax: 'HT', photoDataUrl: '',
  banner1: 'PROMO', banner2: 'DU MOMENT'
};

export default function FicheProduit() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  // En mode « Voir en tant que », on applique le rôle et les filiales de l'utilisateur simulé
  const { user, isSimulating } = useEffectiveUser();
  const isAdmin = user?.role === 'admin';
  const iframeRef = useRef(null);
  const pending = useRef({});
  const [bridgeReady, setBridgeReady] = useState(false);

  // Filiales autorisées pour cet utilisateur (toutes pour un admin)
  const [allowed, setAllowed] = useState(null); // null = en cours de chargement ; [] = aucune

  const [form, setForm] = useState(EMPTY);
  const formRef = useRef(form);
  formRef.current = form;

  const [reference, setReference] = useState('');
  const [fournisseur, setFournisseur] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [found, setFound] = useState(false);
  const [meta, setMeta] = useState(null);       // { fromRef, tokensEstimated, photoValidee, categorie, source_info }
  const [photoOpen, setPhotoOpen] = useState(false);

  // Progression perçue
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const progressTimer = useRef(null);
  const STAGES = [
    { until: 35, label: 'Recherche du produit sur internet…' },
    { until: 62, label: 'Analyse des caractéristiques…' },
    { until: 90, label: 'Récupération de la photo (fond blanc de préférence)…' },
  ];
  const startProgress = useCallback(() => {
    clearInterval(progressTimer.current);
    setProgress(6); setStage(STAGES[0].label);
    progressTimer.current = setInterval(() => {
      setProgress((p) => {
        const next = p + (92 - p) * 0.07;
        setStage((STAGES.find(s => next < s.until) || STAGES[STAGES.length - 1]).label);
        return next;
      });
    }, 280);
  }, []);
  const stopProgress = useCallback((ok) => {
    clearInterval(progressTimer.current); progressTimer.current = null;
    if (ok) { setStage('Affiche prête ✓'); setProgress(100); setTimeout(() => { setProgress(0); setStage(''); }, 1000); }
    else { setProgress(0); setStage(''); }
  }, []);
  useEffect(() => () => clearInterval(progressTimer.current), []);

  // Messages de l'aperçu
  useEffect(() => {
    const onMsg = (e) => {
      const m = e.data || {};
      if (m.type === 'bridgeReady') { setBridgeReady(true); return; }
      // Clic sur la photo de l'affiche → ouvre le sélecteur
      if (m.type === 'requestPhoto') { setPhotoOpen(true); return; }
      // Texte modifié directement sur l'affiche → on synchronise le panneau (sans renvoyer, pour éviter une boucle)
      if (m.type === 'fieldEdited') {
        const MAP = {
          t1: 'banner1', t2: 'banner2', dates: 'dates', brand: 'brand',
          title: 'title', spec: 'spec', old: 'old', price: 'price', ref: 'ref'
        };
        const key = MAP[m.field];
        if (key) setForm((prev) => ({ ...prev, [key]: m.value }));
        return;
      }
      if (m.type === 'filled' && pending.current.filled) { pending.current.filled(m); pending.current.filled = null; }
      if (m.type === 'png' && pending.current.png) { pending.current.png(m); pending.current.png = null; }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const post = useCallback((msg) => { iframeRef.current?.contentWindow?.postMessage(msg, '*'); }, []);
  const waitFor = (key, timeoutMs = 20000) => new Promise((resolve) => {
    pending.current[key] = resolve;
    setTimeout(() => { if (pending.current[key]) { pending.current[key] = null; resolve({ timeout: true }); } }, timeoutMs);
  });

  const pushToIframe = useCallback((f, includePhoto = false) => {
    const data = {
      branch: f.filiale, mode: 0, dates: f.dates, brand: f.brand, ref: f.ref,
      title: f.title, spec: f.spec, old: f.old, price: f.price, tax: f.tax,
      banner1: f.banner1, banner2: f.banner2
    };
    if (includePhoto) data.photoDataUrl = f.photoDataUrl || '';
    post({ type: 'fillFiche', data });
  }, [post]);

  // Pousse l'état courant dès que l'aperçu est prêt
  useEffect(() => { if (bridgeReady) pushToIframe(formRef.current, true); }, [bridgeReady, pushToIframe]);

  const updateField = (patch) => setForm((prev) => { const nf = { ...prev, ...patch }; pushToIframe(nf, false); return nf; });

  // Charge les filiales autorisées (toutes pour un admin)
  useEffect(() => {
    let cancel = false;
    (async () => {
      if (isAdmin) { setAllowed(FILIALES.map((_, i) => i)); return; }
      try {
        const email = (user?.email || '').toLowerCase();
        const profs = email && base44.entities.UserProfile
          ? await base44.entities.UserProfile.filter({ user_email: email })
          : [];
        const names = (profs[0]?.filiales) || [];
        // Aucune restriction enregistrée → accès à TOUTES les filiales.
        // Un admin peut ensuite restreindre explicitement dans « Utilisateurs ».
        const idx = names.length === 0
          ? FILIALES.map((_, i) => i)
          : FILIALES.map((f, i) => names.includes(f) ? i : -1).filter(i => i >= 0);
        if (!cancel) setAllowed(idx.length ? idx : FILIALES.map((_, i) => i));
      } catch {
        // En cas d'indisponibilité du profil, on n'empêche jamais de travailler
        if (!cancel) setAllowed(FILIALES.map((_, i) => i));
      }
    })();
    return () => { cancel = true; };
  }, [isAdmin, user]);

  // Cale la filiale courante sur la première filiale autorisée
  useEffect(() => {
    if (allowed && allowed.length && !allowed.includes(formRef.current.filiale)) {
      setForm((f) => ({ ...f, filiale: allowed[0] }));
    }
  }, [allowed]);

  const searchOne = async (ref, four, force = false) => {
    const res = await base44.functions.invoke('searchProduct', {
      reference: ref,
      fournisseur: four,
      filiale: FILIALES[formRef.current.filiale] || '',
      force
    });
    return res.data;
  };

  const handleSearch = async (e, force = false) => {
    e?.preventDefault?.();
    setError('');
    if (!reference.trim()) { setError('Indiquez d’abord la référence du produit.'); return; }
    setLoading(true);
    startProgress();
    try {
      const data = await searchOne(reference.trim(), fournisseur.trim(), force);
      if (data?.error) throw new Error(data.error);
      setForm((prev) => {
        const nf = {
          ...prev,
          brand: data.marque || fournisseur.trim() || prev.brand,
          ref: reference.trim(),
          title: data.designation || '',
          spec: data.caracteristiques || '',
          old: data.prix != null ? String(data.prix) : prev.old,
          photoDataUrl: data.photoDataUrl || ''
        };
        pushToIframe(nf, true);
        return nf;
      });
      setMeta({
        fromRef: !!data.fromRef,
        tokensEstimated: data.tokensEstimated || 0,
        photoValidee: !!data.photoValidee,
        categorie: data.categorie || '',
        source_info: data.source_info || ''
      });
      setFound(true);
      stopProgress(true);
    } catch (err) {
      setError(err?.message || 'Produit introuvable. Vérifiez la référence / le fournisseur.');
      stopProgress(false);
    } finally {
      setLoading(false);
    }
  };

  // Photo choisie manuellement : on l'applique à l'affiche ET on la mémorise dans le référentiel
  const handlePickPhoto = (dataUrl, pickMeta = {}) => {
    setForm((prev) => {
      const nf = { ...prev, photoDataUrl: dataUrl };
      pushToIframe(nf, true);
      return nf;
    });
    setMeta((m) => ({ ...(m || {}), photoValidee: true }));
    const current = formRef.current;
    (async () => {
      try {
        await base44.functions.invoke('saveProductRef', {
          reference: current.ref || reference.trim(),
          marque: current.brand || fournisseur.trim(),
          designation: current.title,
          caracteristiques: current.spec,
          categorie: meta?.categorie || '',
          source_info: meta?.source_info || '',
          photo_url: pickMeta.photo_url || '',
          photo_data_url: pickMeta.photo_url ? '' : dataUrl, // image importée → on l'héberge
          photo_validee: true,
          origin: 'manuel'
        });
      } catch { /* la correction visuelle reste appliquée même si l'archivage échoue */ }
    })();
  };

  const downloadDataUrl = (dataUrl, name) => {
    const a = document.createElement('a');
    a.href = dataUrl; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  const handleDownload = async () => {
    post({ type: 'exportPng', name: form.ref });
    const png = await waitFor('png');
    if (png?.dataUrl) {
      const safe = (form.ref || 'affiche').replace(/[^a-z0-9]/gi, '_');
      downloadDataUrl(png.dataUrl, `Promo_${FILIALES[form.filiale].replaceAll(' ', '_')}_${safe}.png`);
    } else {
      setError("L'image n'a pas pu être générée. Réessayez.");
    }
  };

  const discount = (() => {
    const a = parseFloat(String(form.old).replace(',', '.'));
    const p = parseFloat(String(form.price).replace(',', '.'));
    if (a > 0 && p >= 0 && p < a) return Math.round(((a - p) / a) * 100);
    return null;
  })();
  const canExport = discount != null;

  // ── Mode « plusieurs affiches » ─────────────────────────────
  const [mainTab, setMainTab] = useState('single'); // 'single' | 'bulk'
  const [bulkText, setBulkText] = useState('');
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkDone, setBulkDone] = useState(0);
  const [bulkTotal, setBulkTotal] = useState(0);
  const [bulkCurrent, setBulkCurrent] = useState('');
  const [bulkLog, setBulkLog] = useState([]);
  const [bulkItems, setBulkItems] = useState([]);   // { ref, title, data, preview, ok }
  const [activeIdx, setActiveIdx] = useState(null); // affiche en cours de relecture

  const parseBulkLines = (txt) => txt.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const p = line.split(/[;\t]/).map(s => s.trim());
    return { reference: p[0], fournisseur: p[1] || fournisseur.trim(), old: p[2] || '', price: p[3] || '' };
  }).filter(r => r.reference);

  const fileNameFor = (ref) =>
    `Promo_${FILIALES[formRef.current.filiale].replaceAll(' ', '_')}_${String(ref || 'affiche').replace(/[^a-z0-9]/gi, '_')}.png`;

  // Prépare TOUTES les affiches (sans les télécharger) pour pouvoir les relire et les corriger
  const handleBulkPrepare = async () => {
    const lines = parseBulkLines(bulkText);
    if (lines.length === 0) { setError('Ajoutez au moins une ligne (référence).'); return; }
    setError(''); setBulkRunning(true); setBulkTotal(lines.length); setBulkDone(0); setBulkLog([]);
    setBulkItems([]); setActiveIdx(null);

    const items = [];
    for (let i = 0; i < lines.length; i++) {
      const { reference: ref, fournisseur: four, old, price } = lines[i];
      setBulkCurrent(ref); startProgress();
      try {
        const data = await searchOne(ref, four);
        if (data?.error) throw new Error(data.error);
        const itemForm = {
          ...formRef.current, brand: data.marque || four || '', ref,
          title: data.designation || '', spec: data.caracteristiques || '',
          old: old || (data.prix != null ? String(data.prix) : ''), price: price || '',
          photoDataUrl: data.photoDataUrl || ''
        };
        pushToIframe(itemForm, true);
        await waitFor('filled');
        setStage('Création de l’aperçu…');
        post({ type: 'exportPng', name: ref });
        const png = await waitFor('png');
        items.push({ ref, title: data.designation || '', data: itemForm, preview: png?.dataUrl || '', ok: true });
        setBulkLog(l => [...l, { ref, ok: true, title: data.designation }]);
      } catch (err) {
        items.push({ ref, title: err?.message || 'Échec', data: null, preview: '', ok: false });
        setBulkLog(l => [...l, { ref, ok: false, title: err?.message || 'Échec' }]);
      }
      setBulkItems([...items]);
      setBulkDone(i + 1);
      await new Promise(r => setTimeout(r, 250));
    }
    clearInterval(progressTimer.current); setStage(''); setBulkCurrent(''); setBulkRunning(false);

    // Affiche la première réussie pour relecture
    const first = items.findIndex(x => x.ok && x.data);
    if (first >= 0) { setForm(items[first].data); pushToIframe(items[first].data, true); setActiveIdx(first); }
  };

  // Mémorise les modifications de l'affiche en cours (données + vignette)
  const captureActive = async () => {
    if (activeIdx == null) return;
    post({ type: 'exportPng', name: 'apercu' });
    const png = await waitFor('png');
    const snapshot = formRef.current;
    setBulkItems((prev) => prev.map((it, i) =>
      i === activeIdx ? { ...it, data: snapshot, title: snapshot.title, preview: png?.dataUrl || it.preview } : it
    ));
  };

  const selectItem = async (i) => {
    if (i === activeIdx || bulkRunning) return;
    const target = bulkItems[i];
    if (!target?.data) return;
    if (activeIdx != null) await captureActive();
    setForm(target.data);
    pushToIframe(target.data, true);
    setActiveIdx(i);
  };

  const downloadOne = async (i) => {
    const it = bulkItems[i];
    if (!it?.data) return;
    const isActive = i === activeIdx;
    // Si ce n'est pas l'affiche affichée, on la charge d'abord ; sinon on exporte le rendu en cours
    if (!isActive) {
      pushToIframe(it.data, true);
      await waitFor('filled');
    }
    post({ type: 'exportPng', name: it.ref });
    const png = await waitFor('png');
    if (png?.dataUrl) downloadDataUrl(png.dataUrl, fileNameFor(it.ref));
    // remet l'affiche en cours de relecture
    if (!isActive && activeIdx != null && bulkItems[activeIdx]?.data) {
      pushToIframe(bulkItems[activeIdx].data, true);
    }
  };

  const downloadAll = async () => {
    if (activeIdx != null) await captureActive();
    const list = bulkItems.filter(x => x.ok && x.data);
    if (!list.length) return;
    setBulkRunning(true); setBulkTotal(list.length); setBulkDone(0);
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      setBulkCurrent(it.ref); setStage('Téléchargement…');
      pushToIframe(it.data, true);
      await waitFor('filled');
      post({ type: 'exportPng', name: it.ref });
      const png = await waitFor('png');
      if (png?.dataUrl) downloadDataUrl(png.dataUrl, fileNameFor(it.ref));
      setBulkDone(i + 1);
      await new Promise(r => setTimeout(r, 250));
    }
    setStage(''); setBulkCurrent(''); setBulkRunning(false);
    if (activeIdx != null && bulkItems[activeIdx]?.data) pushToIframe(bulkItems[activeIdx].data, true);
  };

  // Si l'utilisateur n'a qu'une seule filiale, on saute l'étape « Votre magasin »
  const oneFiliale = Array.isArray(allowed) && allowed.length === 1;
  const stepNo = (n) => (oneFiliale ? n - 1 : n);

  const stepNum = (n, done) => (
    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${done ? 'bg-emerald-500 text-white' : 'bg-primary text-primary-foreground'}`}>
      {done ? <CheckCircle2 className="w-4 h-4" /> : n}
    </span>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {isAdmin && (
              <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={() => navigate('/')}>
                <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">Administration</span>
              </Button>
            )}
            <h1 className="font-bold text-lg flex items-center gap-2"><FileText className="w-5 h-5 text-primary" /> Créer une affiche promo</h1>
          </div>
          {!isSimulating && (
            <button onClick={() => logout()} className="text-sm text-muted-foreground hover:text-foreground transition-colors">Se déconnecter</button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6 grid lg:grid-cols-[minmax(0,420px)_1fr] gap-6 items-start">
        {/* Colonne gauche : parcours guidé */}
        <div className="space-y-4">
          {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}

          {/* Onglets : une affiche / plusieurs affiches */}
          <div className="grid grid-cols-2 gap-1.5 bg-card rounded-2xl border border-border p-1.5">
            {[
              { id: 'single', label: 'Une affiche', icon: FileText },
              { id: 'bulk', label: 'Plusieurs à la fois', icon: Layers },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMainTab(t.id)}
                className={`inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition ${
                  mainTab === t.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <t.icon className="w-4 h-4" /> {t.label}
              </button>
            ))}
          </div>

          {/* Étape 1 : magasin — masquée si l'utilisateur n'a qu'une seule filiale */}
          {oneFiliale ? (
            <div className="flex items-center gap-2 px-1 text-sm text-muted-foreground">
              <Store className="w-4 h-4 shrink-0" />
              <span>Magasin : <strong className="text-foreground">{FILIALES[allowed[0]]}</strong></span>
            </div>
          ) : (
            <section className="bg-card rounded-2xl border border-border p-5">
              <div className="flex items-center gap-3 mb-3">
                {stepNum(1)}
                <h2 className="font-semibold flex items-center gap-2"><Store className="w-4 h-4 text-muted-foreground" /> Votre magasin</h2>
              </div>
              <select
                value={form.filiale}
                onChange={(e) => updateField({ filiale: Number(e.target.value) })}
                disabled={!allowed || allowed.length === 0}
                className="w-full h-12 rounded-lg border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer disabled:opacity-60"
              >
                {(allowed || []).map((i) => <option key={FILIALES[i]} value={i}>{FILIALES[i]}</option>)}
              </select>
              {allowed && allowed.length === 0 && (
                <p className="mt-2 text-xs text-amber-600">
                  Aucune filiale ne vous est attribuée. Demandez à un administrateur de vous en attribuer dans « Utilisateurs ».
                </p>
              )}
            </section>
          )}

          {mainTab === 'single' && (<>
          {/* Étape 2 : produit */}
          <section className="bg-card rounded-2xl border border-border p-5">
            <div className="flex items-center gap-3 mb-3">
              {stepNum(stepNo(2), found)}
              <h2 className="font-semibold flex items-center gap-2"><Search className="w-4 h-4 text-muted-foreground" /> Quel produit ?</h2>
            </div>
            <form onSubmit={handleSearch} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="ref" className="text-sm">Référence <span className="text-muted-foreground font-normal">(obligatoire)</span></Label>
                <Input id="ref" placeholder="ex : GYS 031432" value={reference} onChange={e => setReference(e.target.value)} className="h-12 text-base" autoFocus />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="four" className="text-sm">Fournisseur / marque <span className="text-muted-foreground font-normal">(conseillé)</span></Label>
                <Input id="four" placeholder="ex : GYS" value={fournisseur} onChange={e => setFournisseur(e.target.value)} className="h-12 text-base" />
              </div>
              <Button type="submit" className="w-full h-12 text-base gap-2" disabled={loading || !bridgeReady || (allowed && allowed.length === 0)}>
                {loading ? <><Loader2 className="w-5 h-5 animate-spin" /> Recherche…</> : <><Search className="w-5 h-5" /> Trouver le produit</>}
              </Button>

              {(loading || progress > 0) && (
                <div className="space-y-1.5 pt-1">
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary transition-all duration-300 ease-out" style={{ width: `${Math.round(progress)}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> {stage || 'Préparation…'}</span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                </div>
              )}
            </form>

            {found && (
              <div className="mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <div className="flex items-start gap-3">
                  {form.photoDataUrl
                    ? <img src={form.photoDataUrl} alt="" className="w-14 h-14 object-contain rounded bg-white border border-emerald-200 shrink-0" />
                    : <div className="w-14 h-14 rounded bg-white flex items-center justify-center shrink-0 border border-emerald-200"><ImageIcon className="w-5 h-5 text-muted-foreground" /></div>}
                  <div className="min-w-0 text-sm flex-1">
                    <p className="font-semibold text-emerald-900 truncate">{form.title || '—'}</p>
                    <p className="text-emerald-700/80 text-xs truncate">{form.spec || 'Vous pouvez compléter ci-dessous'}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {meta?.fromRef ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-100 text-sky-700">
                          <Database className="w-3 h-3" /> Référentiel — sans IA
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-100 text-violet-700">
                          <Sparkles className="w-3 h-3" /> Trouvé par l’IA
                        </span>
                      )}
                      {meta?.photoValidee && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" /> Photo validée
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {!form.photoDataUrl && (
                  <p className="text-xs text-amber-700 mt-2">Aucune photo trouvée — choisissez-en une ci-dessous.</p>
                )}
              </div>
            )}

            {/* Correction de la photo — toujours accessible dès qu'une référence est saisie */}
            {reference.trim() && (
              <div className="mt-3 flex items-center gap-2">
                <Button type="button" variant="outline" className="h-10 gap-2 flex-1" onClick={() => setPhotoOpen(true)}>
                  <ImageIcon className="w-4 h-4" />
                  {form.photoDataUrl ? 'Changer la photo' : 'Choisir une photo'}
                </Button>
                {found && (
                  <Button type="button" variant="ghost" className="h-10 gap-2 text-xs" title="Refaire une recherche IA en ignorant le référentiel"
                    onClick={() => handleSearch(null, true)}>
                    <Sparkles className="w-4 h-4" /> Re-chercher
                  </Button>
                )}
              </div>
            )}
          </section>

          {/* Titre de l'affiche — grand bandeau doré, texte libre */}
          <section className="bg-card rounded-2xl border border-border p-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold shrink-0" style={{ background: '#ffbc00', color: '#003780' }}>T</span>
              <h2 className="font-semibold">Titre de l’affiche</h2>
            </div>
            <p className="text-xs text-muted-foreground mb-3">Le grand bandeau doré « PROMO / DU MOMENT ». Modifiez-le librement.</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="b1" className="text-xs">Ligne 1</Label>
                <Input id="b1" placeholder="PROMO" value={form.banner1} onChange={e => updateField({ banner1: e.target.value })} className="h-11 text-base" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b2" className="text-xs">Ligne 2</Label>
                <Input id="b2" placeholder="DU MOMENT" value={form.banner2} onChange={e => updateField({ banner2: e.target.value })} className="h-11 text-base" />
              </div>
            </div>
          </section>

          {/* Étape 3 : prix */}
          <section className={`bg-card rounded-2xl border p-5 transition ${found ? 'border-border' : 'border-dashed border-border opacity-70'}`}>
            <div className="flex items-center gap-3 mb-3">
              {stepNum(stepNo(3), canExport)}
              <h2 className="font-semibold flex items-center gap-2"><Percent className="w-4 h-4 text-muted-foreground" /> Votre offre</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="old" className="text-sm">Prix initial (€)</Label>
                <Input id="old" inputMode="decimal" placeholder="440" value={form.old} onChange={e => updateField({ old: e.target.value })} className="h-12 text-base" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="price" className="text-sm font-semibold text-primary">Prix promo (€)</Label>
                <Input id="price" inputMode="decimal" placeholder="374" value={form.price} onChange={e => updateField({ price: e.target.value })} className="h-12 text-base border-primary/40 focus-visible:ring-primary" />
              </div>
            </div>
            <div className="flex items-center justify-between mt-3">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Tarif</span>
                <div className="inline-flex rounded-lg border border-border overflow-hidden">
                  {['HT', 'TTC'].map(t => (
                    <button key={t} type="button" onClick={() => updateField({ tax: t })}
                      className={`px-3 py-1.5 text-sm ${form.tax === t ? 'bg-primary text-primary-foreground' : 'bg-transparent text-muted-foreground'}`}>{t}</button>
                  ))}
                </div>
              </div>
              {discount != null
                ? <span className="text-sm font-bold text-emerald-600">Remise −{discount} %</span>
                : <span className="text-xs text-muted-foreground">Le prix promo doit être inférieur au prix initial</span>}
            </div>
            <div className="mt-3 space-y-1.5">
              <Label htmlFor="dates" className="text-sm">Période de l’offre <span className="text-muted-foreground font-normal">(facultatif)</span></Label>
              <Input id="dates" placeholder="ex : Du 1er au 15 mars" value={form.dates} onChange={e => updateField({ dates: e.target.value })} className="h-11" />
            </div>
          </section>

          {/* Étape 4 : export */}
          <section className="bg-card rounded-2xl border border-border p-5">
            <div className="flex items-center gap-3 mb-3">
              {stepNum(stepNo(4))}
              <h2 className="font-semibold flex items-center gap-2"><Download className="w-4 h-4 text-muted-foreground" /> Récupérer l’affiche</h2>
            </div>
            {!canExport && <p className="text-xs text-muted-foreground mb-3">Renseignez les prix pour activer le téléchargement.</p>}
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={handleDownload} disabled={!canExport} className="h-12 gap-2"><Download className="w-5 h-5" /> Image (PNG)</Button>
              <Button onClick={() => post({ type: 'print' })} disabled={!canExport} variant="secondary" className="h-12 gap-2"><Printer className="w-5 h-5" /> Imprimer / PDF</Button>
            </div>
          </section>
          </>)}

          {/* ── Onglet : plusieurs affiches à la fois ── */}
          {mainTab === 'bulk' && (
            <section className="bg-card rounded-2xl border border-border p-5 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </span>
                <h2 className="font-semibold">Plusieurs affiches à la fois</h2>
              </div>

              <div className="rounded-lg bg-muted/40 border border-border p-3 text-xs text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">Une ligne par produit :</p>
                <p><code className="bg-background px-1 rounded">référence ; fournisseur ; prix initial ; prix promo</code></p>
                <p>Les prix sont facultatifs. Une affiche PNG est téléchargée par ligne, pour la filiale choisie ci-dessus.</p>
              </div>

              <Textarea
                value={bulkText}
                onChange={e => setBulkText(e.target.value)}
                className="min-h-[180px] font-mono text-sm"
                placeholder={"GYS 031432 ; GYS ; 440 ; 374\n7000550FR ; Kramp ; 120 ; 99\n963435 ; Amazone"}
              />

              <Button onClick={handleBulkPrepare} disabled={bulkRunning || !bridgeReady} className="w-full h-12 text-base gap-2">
                {bulkRunning
                  ? <><Loader2 className="w-5 h-5 animate-spin" /> {bulkDone}/{bulkTotal}…</>
                  : <><Layers className="w-5 h-5" /> Préparer les affiches</>}
              </Button>

              {bulkRunning && (
                <div className="space-y-1.5">
                  <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${bulkTotal ? Math.round((bulkDone / bulkTotal) * 100) : 0}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground truncate flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span className="font-mono">{bulkCurrent}</span> — {stage}
                  </p>
                </div>
              )}

              {/* Affiches préparées : cliquer pour relire / corriger */}
              {bulkItems.length > 0 && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">
                      {bulkItems.filter(i => i.ok).length} affiche{bulkItems.filter(i => i.ok).length > 1 ? 's' : ''} prête{bulkItems.filter(i => i.ok).length > 1 ? 's' : ''}
                    </p>
                    <span className="text-xs text-muted-foreground">Cliquez pour corriger</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 max-h-72 overflow-auto p-0.5">
                    {bulkItems.map((it, i) => (
                      <button
                        key={`${it.ref}-${i}`}
                        type="button"
                        onClick={() => selectItem(i)}
                        disabled={!it.ok || bulkRunning}
                        title={it.ok ? `${it.ref} — ${it.title}` : `${it.ref} — ${it.title}`}
                        className={`relative rounded-lg border-2 overflow-hidden bg-white transition text-left disabled:opacity-60 disabled:cursor-not-allowed ${
                          i === activeIdx ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/50'
                        }`}
                      >
                        <div className="aspect-[210/297] bg-slate-50 flex items-center justify-center">
                          {it.preview
                            ? <img src={it.preview} alt="" className="w-full h-full object-contain" />
                            : <span className="text-[10px] text-muted-foreground px-1 text-center">{it.ok ? '—' : 'Échec'}</span>}
                        </div>
                        <div className="px-1.5 py-1 border-t border-border">
                          <p className="font-mono text-[10px] text-primary truncate">{it.ref}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{it.title || '—'}</p>
                        </div>
                        {i === activeIdx && (
                          <span className="absolute top-1 right-1 bg-primary text-primary-foreground text-[9px] px-1 rounded">en cours</span>
                        )}
                        {!it.ok && <span className="absolute top-1 left-1 text-amber-600 text-[11px]">⚠</span>}
                      </button>
                    ))}
                  </div>

                  {/* Éditeur rapide de l'affiche sélectionnée */}
                  {activeIdx != null && bulkItems[activeIdx]?.ok && (
                    <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-3">
                      <p className="text-xs text-muted-foreground">
                        Vous corrigez <strong className="text-foreground font-mono">{bulkItems[activeIdx].ref}</strong> —
                        cliquez directement sur l’affiche à droite, ou ajustez les prix ici.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label htmlFor="b-old" className="text-xs">Prix initial (€)</Label>
                          <Input id="b-old" inputMode="decimal" value={form.old} onChange={e => updateField({ old: e.target.value })} className="h-10" />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="b-price" className="text-xs font-semibold text-primary">Prix promo (€)</Label>
                          <Input id="b-price" inputMode="decimal" value={form.price} onChange={e => updateField({ price: e.target.value })} className="h-10 border-primary/40" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        {discount != null
                          ? <span className="text-xs font-bold text-emerald-600">Remise −{discount} %</span>
                          : <span className="text-[11px] text-muted-foreground">Prix promo &lt; prix initial</span>}
                        <div className="flex gap-2">
                          <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => setPhotoOpen(true)}>
                            <ImageIcon className="w-3.5 h-3.5" /> Photo
                          </Button>
                          <Button type="button" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => downloadOne(activeIdx)}>
                            <Download className="w-3.5 h-3.5" /> Cette affiche
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  <Button onClick={downloadAll} disabled={bulkRunning || !bulkItems.some(i => i.ok)} variant="secondary" className="w-full h-12 text-base gap-2">
                    <Download className="w-5 h-5" /> Tout télécharger ({bulkItems.filter(i => i.ok).length})
                  </Button>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Colonne droite : aperçu live */}
        <div className="lg:sticky lg:top-24">
          <div className="bg-card rounded-2xl border border-border overflow-hidden">
            <div className="px-4 py-2.5 border-b border-border flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate">
                <strong className="text-foreground">Cliquez directement sur l’affiche</strong> pour corriger un texte — ou sur la photo pour la changer.
              </span>
            </div>
            <iframe ref={iframeRef} title="Aperçu de l’affiche" src="/promo-fiche.html"
              className="w-full bg-[#e7edf4]" style={{ height: '760px', border: 'none' }} />
          </div>
          {!bridgeReady && (
            <p className="mt-2 text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Chargement de l’aperçu…</p>
          )}
        </div>
      </main>

      <PhotoPicker
        open={photoOpen}
        onClose={() => setPhotoOpen(false)}
        reference={reference.trim() || form.ref}
        fournisseur={fournisseur.trim() || form.brand}
        onPick={handlePickPhoto}
      />
    </div>
  );
}