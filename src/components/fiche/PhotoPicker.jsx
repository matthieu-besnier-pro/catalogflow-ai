import React, { useState, useRef, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, Link2, UploadCloud, Loader2, Check, ImageOff, Sparkles } from "lucide-react";

// Redimensionne une image locale pour éviter des fichiers énormes dans l'affiche
function fileToDataUrl(file, maxSide = 1400) {
  return new Promise((resolve, reject) => {
    if (!file.type?.startsWith('image/')) { reject(new Error("Ce fichier n'est pas une image.")); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Fichier illisible.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image illisible (essayez un JPG ou PNG).'));
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.width, img.height));
        if (k === 1) { resolve(String(reader.result)); return; }
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const isPng = /png/i.test(file.type);
        resolve(c.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function PhotoPicker({ open, onClose, reference, fournisseur, onPick }) {
  const [tab, setTab] = useState('search');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Recherche
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [picking, setPicking] = useState('');

  // Lien
  const [url, setUrl] = useState('');

  // Import
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (open) {
      setError('');
      setQuery([fournisseur, reference].filter(Boolean).join(' ').trim());
      setResults([]);
      setUrl('');
      setTab('search');
    }
  }, [open, reference, fournisseur]);

  const runSearch = async (e) => {
    e?.preventDefault?.();
    setError(''); setSearching(true); setResults([]);
    try {
      const res = await base44.functions.invoke('searchImages', { reference, fournisseur, query });
      const data = res.data;
      if (data?.error) throw new Error(data.error);
      setResults(data.results || []);
      if (!data.results?.length) setError('Aucune image trouvée. Essayez d’autres mots-clés.');
    } catch (err) {
      setError(err?.message || 'La recherche d’images a échoué.');
    } finally {
      setSearching(false);
    }
  };

  // Lance une première recherche à l'ouverture
  useEffect(() => {
    if (open && tab === 'search' && query && results.length === 0 && !searching) {
      runSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const applyRemote = async (imgUrl) => {
    setError(''); setPicking(imgUrl); setBusy(true);
    try {
      const res = await base44.functions.invoke('fetchImage', { url: imgUrl });
      const data = res.data;
      if (data?.error) throw new Error(data.error);
      onPick(data.dataUrl, { photo_url: imgUrl });
      onClose();
    } catch (err) {
      setError(err?.message || "Impossible d'utiliser cette image. Essayez-en une autre.");
    } finally {
      setPicking(''); setBusy(false);
    }
  };

  const applyFile = async (file) => {
    setError(''); setBusy(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      onPick(dataUrl, { photo_url: '' });
      onClose();
    } catch (err) {
      setError(err?.message || 'Image illisible.');
    } finally {
      setBusy(false);
    }
  };

  const TABS = [
    { id: 'search', label: 'Rechercher', icon: Search },
    { id: 'link', label: 'Coller un lien', icon: Link2 },
    { id: 'upload', label: 'Importer', icon: UploadCloud },
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy && !o) onClose(); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </span>
            Choisir la photo du produit
          </DialogTitle>
        </DialogHeader>

        {/* Onglets */}
        <div className="flex gap-2">
          {TABS.map(t => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)}
              className={`px-3 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition ${tab === t.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>

        {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}

        {/* Recherche */}
        {tab === 'search' && (
          <div className="space-y-3">
            <form onSubmit={runSearch} className="flex gap-2">
              <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="ex : GYS 031432 poste à souder" className="h-11" />
              <Button type="submit" className="h-11 gap-2 shrink-0" disabled={searching}>
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Chercher
              </Button>
            </form>
            <p className="text-xs text-muted-foreground">Cliquez sur une image pour l’utiliser. Les photos détourées (fond blanc) apparaissent en premier.</p>

            {searching ? (
              <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : results.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-[46vh] overflow-auto p-0.5">
                {results.map((r) => (
                  <button key={r.url} type="button" onClick={() => applyRemote(r.url)} disabled={busy}
                    title={r.source || r.title}
                    className="relative aspect-square rounded-lg border border-border bg-white overflow-hidden hover:border-primary hover:ring-2 hover:ring-primary/30 transition disabled:opacity-50">
                    <img src={r.thumbnail} alt="" loading="lazy" className="w-full h-full object-contain p-1"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    {r.cutout && <span className="absolute top-1 left-1 text-[9px] bg-emerald-500 text-white px-1 rounded">PNG</span>}
                    {picking === r.url && (
                      <span className="absolute inset-0 bg-white/70 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-primary" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-sm text-muted-foreground">
                <ImageOff className="w-8 h-8 mx-auto mb-2 opacity-50" />
                Lancez une recherche pour voir des propositions.
              </div>
            )}
          </div>
        )}

        {/* Lien */}
        {tab === 'link' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="imgurl" className="text-sm">Adresse de l’image (clic droit sur une image → « Copier l’adresse de l’image »)</Label>
              <Input id="imgurl" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…/photo.png" className="h-11 font-mono text-xs" />
            </div>
            <Button className="h-11 gap-2" disabled={busy || !url.trim()} onClick={() => applyRemote(url.trim())}>
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Chargement…</> : <><Check className="w-4 h-4" /> Utiliser cette image</>}
            </Button>
          </div>
        )}

        {/* Import */}
        {tab === 'upload' && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) applyFile(f); }}
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition ${dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
          >
            {busy ? (
              <Loader2 className="w-10 h-10 mx-auto animate-spin text-primary" />
            ) : (
              <>
                <UploadCloud className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                <p className="font-medium">Glissez une photo ici</p>
                <p className="text-sm text-muted-foreground mt-1">ou cliquez pour choisir un fichier (JPG, PNG)</p>
              </>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) applyFile(f); e.target.value = ''; }} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}