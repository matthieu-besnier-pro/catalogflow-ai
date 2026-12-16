import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  ArrowLeft, Loader2, Database, Search, Trash2, Sparkles, CheckCircle2,
  ImageOff, ExternalLink, RefreshCw
} from "lucide-react";

export default function Referentiel() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [confirmId, setConfirmId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const { data: items = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['productRefs'],
    queryFn: () => base44.entities.ProductRef.list('-updated_date', 500)
  });

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter(p =>
      [p.reference, p.marque, p.designation, p.categorie]
        .filter(Boolean).some(v => String(v).toLowerCase().includes(s))
    );
  }, [items, q]);

  const remove = async (id) => {
    setDeleting(id);
    try {
      await base44.entities.ProductRef.delete(id);
      queryClient.invalidateQueries({ queryKey: ['productRefs'] });
    } catch { /* ignore */ }
    setDeleting(null);
    setConfirmId(null);
  };

  const photoOf = (p) => p.photo_file_url || p.photo_url || '';

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')}><ArrowLeft className="w-4 h-4" /></Button>
            <h1 className="font-bold text-lg flex items-center gap-2">
              <Database className="w-5 h-5 text-primary" /> Référentiel produits
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {!isLoading && !isError && <Badge variant="outline">{items.length} fiche{items.length > 1 ? 's' : ''}</Badge>}
            <Button variant="outline" size="icon" onClick={() => refetch()} title="Rafraîchir"><RefreshCw className="w-4 h-4" /></Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="mb-5 flex items-start gap-3 p-4 rounded-xl bg-muted/40 border border-border">
          <Database className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <p className="text-sm text-muted-foreground">
            Chaque recherche produit est archivée ici. La prochaine fois que la même référence est demandée,
            la fiche est réutilisée <strong className="text-foreground">sans consommer d’IA</strong>.
            Les photos corrigées à la main sont conservées en priorité.
          </p>
        </div>

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher une référence, une marque, un produit…" className="pl-10 h-11" />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : isError ? (
          <div className="text-center py-20">
            <ImageOff className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-2">Référentiel indisponible</p>
            <p className="text-sm text-muted-foreground">L’entité ProductRef n’est peut-être pas encore synchronisée dans Base44.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <Database className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-2">{q ? 'Aucun résultat' : 'Référentiel vide'}</p>
            <p className="text-sm text-muted-foreground">
              {q ? 'Essayez un autre mot-clé.' : 'Il se remplira automatiquement à chaque recherche produit.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((p) => (
              <Card key={p.id} className="p-3 border-border">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded bg-white border border-border shrink-0 flex items-center justify-center overflow-hidden">
                    {photoOf(p)
                      ? <img src={photoOf(p)} alt="" className="w-full h-full object-contain p-0.5" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      : <ImageOff className="w-5 h-5 text-muted-foreground" />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-primary">{p.reference}</span>
                      {p.marque && <span className="text-xs text-muted-foreground">· {p.marque}</span>}
                      {p.photo_validee ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" /> Photo validée
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-violet-100 text-violet-700">
                          <Sparkles className="w-3 h-3" /> IA
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-sm truncate">{p.designation || '—'}</p>
                    <p className="text-xs text-muted-foreground truncate">{p.caracteristiques || ''}</p>
                  </div>

                  <div className="text-right shrink-0 flex items-center gap-3">
                    <div className="text-xs text-muted-foreground">
                      {p.uses > 0 && <div>{p.uses} util.</div>}
                      {p.source_info && (
                        <a href={p.source_info} target="_blank" rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline">
                          source <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    {confirmId === p.id ? (
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => remove(p.id)} disabled={deleting === p.id}>
                          {deleting === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Oui'}
                        </Button>
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setConfirmId(null)}>Non</Button>
                      </div>
                    ) : (
                      <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive"
                        onClick={() => setConfirmId(p.id)} title="Supprimer du référentiel">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
