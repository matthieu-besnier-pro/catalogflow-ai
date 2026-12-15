import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader2, Wand2, Sparkles, Image as ImageIcon, FileDown, FileText } from "lucide-react";

const FILIALES = [
  'Gonnin Duris', 'Agri Montauban', 'Agri Santerre', 'Aprolia', 'Migaud', 'Sicloe', 'Socoteam'
];

export default function FicheProduit() {
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  const pending = useRef({});
  const [bridgeReady, setBridgeReady] = useState(false);

  const [tab, setTab] = useState('single'); // 'single' | 'bulk'
  const [filiale, setFiliale] = useState(0);

  // Une fiche
  const [reference, setReference] = useState('');
  const [fournisseur, setFournisseur] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  // Progression (perçue) de la recherche
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const progressTimer = useRef(null);

  const STAGES = [
    { until: 35, label: 'Recherche du produit sur internet…' },
    { until: 60, label: 'Analyse des informations et caractéristiques…' },
    { until: 90, label: 'Récupération de la photo du produit…' },
  ];

  const startProgress = useCallback(() => {
    clearInterval(progressTimer.current);
    setProgress(6);
    setStage(STAGES[0].label);
    progressTimer.current = setInterval(() => {
      setProgress((p) => {
        const next = p + (92 - p) * 0.07; // asymptote vers ~92 %
        const st = STAGES.find(s => next < s.until) || STAGES[STAGES.length - 1];
        setStage(st.label);
        return next;
      });
    }, 280);
  }, []);

  const stopProgress = useCallback((ok) => {
    clearInterval(progressTimer.current);
    progressTimer.current = null;
    if (ok) {
      setStage('Mise en page de la fiche…');
      setProgress(100);
      setTimeout(() => { setProgress(0); setStage(''); }, 900);
    } else {
      setProgress(0);
      setStage('');
    }
  }, []);

  useEffect(() => () => clearInterval(progressTimer.current), []);

  // En masse
  const [bulkText, setBulkText] = useState('');
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkDone, setBulkDone] = useState(0);
  const [bulkTotal, setBulkTotal] = useState(0);
  const [bulkLog, setBulkLog] = useState([]);
  const [bulkCurrent, setBulkCurrent] = useState('');

  // Réception des messages de l'iframe (pont)
  useEffect(() => {
    const onMsg = (e) => {
      const m = e.data || {};
      if (m.type === 'bridgeReady') { setBridgeReady(true); return; }
      if (m.type === 'filled' && pending.current.filled) { pending.current.filled(m); pending.current.filled = null; }
      if (m.type === 'png' && pending.current.png) { pending.current.png(m); pending.current.png = null; }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const post = useCallback((msg) => {
    iframeRef.current?.contentWindow?.postMessage(msg, '*');
  }, []);

  const waitFor = (key, timeoutMs = 20000) => new Promise((resolve) => {
    pending.current[key] = resolve;
    setTimeout(() => { if (pending.current[key]) { pending.current[key] = null; resolve({ timeout: true }); } }, timeoutMs);
  });

  const searchOne = async (ref, four) => {
    const res = await base44.functions.invoke('searchProduct', { reference: ref, fournisseur: four });
    return res.data;
  };

  const fillIframe = async (data, branchIdx, overrides = {}) => {
    const old = overrides.old != null && overrides.old !== '' ? String(overrides.old)
      : (data.prix != null ? String(data.prix) : '');
    post({
      type: 'fillFiche',
      data: {
        branch: branchIdx,
        mode: 0,
        brand: data.marque || '',
        ref: data.reference || '',
        title: data.designation || '',
        spec: data.caracteristiques || '',
        old,
        price: overrides.price != null ? String(overrides.price) : '',
        tax: 'HT',
        photoDataUrl: data.photoDataUrl || ''
      }
    });
    await waitFor('filled');
  };

  const handleSingle = async (e) => {
    e.preventDefault();
    setError('');
    if (!reference.trim()) { setError('Indiquez une référence.'); return; }
    setLoading(true);
    setResult(null);
    startProgress();
    try {
      const data = await searchOne(reference.trim(), fournisseur.trim());
      if (data?.error) throw new Error(data.error);
      setResult(data);
      await fillIframe(data, filiale);
      stopProgress(true);
    } catch (err) {
      setError(err?.message || 'Échec de la recherche.');
      stopProgress(false);
    } finally {
      setLoading(false);
    }
  };

  const downloadDataUrl = (dataUrl, name) => {
    const a = document.createElement('a');
    a.href = dataUrl; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  };

  const parseBulkLines = (txt) => txt.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const parts = line.split(/[;\t]/).map(s => s.trim());
    return {
      reference: parts[0],
      fournisseur: parts[1] || fournisseur.trim(),
      old: parts[2] || '',
      price: parts[3] || ''
    };
  }).filter(r => r.reference);

  const handleBulk = async () => {
    const lines = parseBulkLines(bulkText);
    if (lines.length === 0) { setError('Ajoutez au moins une référence.'); return; }
    setError('');
    setBulkRunning(true);
    setBulkTotal(lines.length);
    setBulkDone(0);
    setBulkLog([]);
    for (let i = 0; i < lines.length; i++) {
      const { reference: ref, fournisseur: four, old, price } = lines[i];
      setBulkCurrent(ref);
      startProgress();
      try {
        const data = await searchOne(ref, four);
        if (data?.error) throw new Error(data.error);
        await fillIframe(data, filiale, { old, price });
        setStage('Génération du PNG…');
        post({ type: 'exportPng', name: ref });
        const png = await waitFor('png');
        if (png?.dataUrl) {
          const safe = ref.replace(/[^a-z0-9]/gi, '_');
          downloadDataUrl(png.dataUrl, `Promo_${FILIALES[filiale].replaceAll(' ', '_')}_${safe}.png`);
          setBulkLog(l => [...l, { ref, ok: true, title: data.designation }]);
        } else {
          setBulkLog(l => [...l, { ref, ok: false, title: 'Export indisponible (vérifiez les prix)' }]);
        }
      } catch (err) {
        setBulkLog(l => [...l, { ref, ok: false, title: err?.message || 'Échec' }]);
      }
      setBulkDone(i + 1);
      await new Promise(r => setTimeout(r, 400));
    }
    clearInterval(progressTimer.current);
    setStage('');
    setBulkCurrent('');
    setBulkRunning(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="font-bold text-lg flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" /> Fiche produit
          </h1>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6 space-y-5">
        {/* Carte de contrôle */}
        <div className="bg-card rounded-2xl border border-border p-5">
          {/* Onglets */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setTab('single')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === 'single' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
            >Une fiche</button>
            <button
              onClick={() => setTab('bulk')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${tab === 'bulk' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
            >En masse</button>
          </div>

          {/* Filiale (commune) */}
          <div className="mb-4 max-w-xs">
            <Label htmlFor="filiale">Filiale</Label>
            <select
              id="filiale"
              value={filiale}
              onChange={(e) => setFiliale(Number(e.target.value))}
              className="w-full h-11 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
            >
              {FILIALES.map((f, i) => <option key={f} value={i}>{f}</option>)}
            </select>
          </div>

          {error && <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}

          {tab === 'single' ? (
            <form onSubmit={handleSingle} className="space-y-4">
              <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                <div className="space-y-2">
                  <Label htmlFor="ref">Référence</Label>
                  <Input id="ref" placeholder="ex : GYS 031432" value={reference} onChange={e => setReference(e.target.value)} className="h-11" autoFocus />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="four">Fournisseur / marque</Label>
                  <Input id="four" placeholder="ex : GYS" value={fournisseur} onChange={e => setFournisseur(e.target.value)} className="h-11" />
                </div>
                <Button type="submit" className="h-11 gap-2" disabled={loading || !bridgeReady}>
                  {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Recherche…</> : <><Wand2 className="w-4 h-4" /> Remplir la fiche</>}
                </Button>
              </div>

              {(loading || progress > 0) && (
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                      style={{ width: `${Math.round(progress)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin" /> {stage || 'Préparation…'}
                    </span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                </div>
              )}

              {result && (
                <div className="flex items-start gap-3 p-3 rounded-lg bg-primary/5 border border-primary/15 text-sm">
                  {result.photoDataUrl
                    ? <img src={result.photoDataUrl} alt="" className="w-14 h-14 object-contain rounded bg-white border border-border shrink-0" />
                    : <div className="w-14 h-14 rounded bg-muted flex items-center justify-center shrink-0"><ImageIcon className="w-5 h-5 text-muted-foreground" /></div>}
                  <div className="min-w-0">
                    <p className="font-semibold">{result.designation || '—'} <span className="text-muted-foreground font-normal">· {result.marque}</span></p>
                    <p className="text-muted-foreground truncate">{result.caracteristiques || 'Aucune caractéristique trouvée'}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {result.prix != null ? `Prix indicatif : ${result.prix} € HT · ` : ''}
                      Ajustez les prix dans l'aperçu ci-dessous, puis exportez (PNG / PDF).
                    </p>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="bulk">Une ligne par produit — <code className="bg-muted px-1 rounded">référence ; fournisseur ; prix initial ; prix promo</code></Label>
                <Textarea
                  id="bulk"
                  placeholder={"GYS 031432 ; GYS ; 440 ; 374\n7000550FR ; Kramp ; 120 ; 99\n963435 ; Amazone   (prix à compléter ensuite)"}
                  value={bulkText}
                  onChange={e => setBulkText(e.target.value)}
                  className="min-h-[140px] font-mono text-sm"
                />
              </div>
              <div className="flex items-center gap-3">
                <Button onClick={handleBulk} className="h-11 gap-2" disabled={bulkRunning || !bridgeReady}>
                  {bulkRunning ? <><Loader2 className="w-4 h-4 animate-spin" /> {bulkDone}/{bulkTotal}…</> : <><FileDown className="w-4 h-4" /> Générer les PNG</>}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Un PNG est téléchargé par ligne. Les prix sont facultatifs : sans prix promo, l'affiche se génère
                  mais le bloc prix reste à compléter.
                </p>
              </div>
              {bulkRunning && (
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                      style={{ width: `${bulkTotal ? Math.round((bulkDone / bulkTotal) * 100) : 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5 truncate">
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      {bulkCurrent ? <><span className="font-mono">{bulkCurrent}</span> — {stage}</> : 'Préparation…'}
                    </span>
                    <span className="shrink-0">{bulkDone}/{bulkTotal}</span>
                  </div>
                </div>
              )}

              {bulkLog.length > 0 && (
                <div className="rounded-lg border border-border divide-y divide-border max-h-56 overflow-auto text-sm">
                  {bulkLog.map((l, i) => (
                    <div key={i} className="flex items-center gap-2 px-3 py-2">
                      <span className={l.ok ? 'text-emerald-600' : 'text-amber-600'}>{l.ok ? '✓' : '⚠'}</span>
                      <span className="font-mono text-xs text-muted-foreground">{l.ref}</span>
                      <span className="truncate text-muted-foreground">{l.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!bridgeReady && (
            <p className="mt-3 text-xs text-muted-foreground flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" /> Chargement de l'éditeur d'affiche…
            </p>
          )}
        </div>

        {/* Aperçu / éditeur (trame HTML) */}
        <div className="bg-card rounded-2xl border border-border overflow-hidden">
          <div className="px-4 py-2 border-b border-border flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="w-4 h-4 text-primary" /> Aperçu & édition de l'affiche — ajustez puis exportez
          </div>
          <iframe
            ref={iframeRef}
            title="Éditeur d'affiche promo"
            src="/promo-fiche.html"
            className="w-full"
            style={{ height: '1100px', border: 'none' }}
          />
        </div>
      </main>
    </div>
  );
}
