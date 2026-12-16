import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Loader2, Download, Zap, Search, Users as UsersIcon, Store, RefreshCw, Info
} from "lucide-react";
import UsageRangePicker, { defaultRange, RANGE_PRESETS } from "@/components/stats/UsageRangePicker";
import UsageTable from "@/components/stats/UsageTable";

const SUMS = ['tokens_total', 'tokens_input', 'tokens_context', 'tokens_output'];
const fmt = (n) => (n || 0).toLocaleString('fr-FR');

const buildQuery = ({ from, to }) => {
  if (!from && !to) return {};
  const range = {};
  if (from) range.$gte = new Date(`${from}T00:00:00`).toISOString();
  if (to) range.$lte = new Date(`${to}T23:59:59.999`).toISOString();
  return { created_date: range };
};

function Kpi({ icon: Icon, label, value, tone }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold leading-none tabular-nums">{value}</p>
        <p className="text-xs text-muted-foreground mt-1 truncate">{label}</p>
      </div>
    </div>
  );
}

export default function Statistiques() {
  const navigate = useNavigate();
  const [range, setRange] = useState(defaultRange);
  const [preset, setPreset] = useState('30d');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['aiUsageStats', range.from, range.to],
    queryFn: async () => {
      const query = buildQuery(range);
      const [byUser, byFiliale, userList] = await Promise.all([
        base44.entities.AiUsage.aggregate({ query, groupBy: 'user_email', sum: SUMS }),
        base44.entities.AiUsage.aggregate({ query, groupBy: 'filiale', sum: SUMS }),
        base44.functions.invoke('manageAppUsers', { action: 'list' })
          .then((r) => r.data.users || [])
          .catch(() => [])
      ]);
      return {
        users: byUser.rows || [],
        filiales: byFiliale.rows || [],
        userList
      };
    }
  });

  const nameByEmail = useMemo(() => {
    const map = {};
    for (const u of data?.userList || []) {
      if (u.email) map[u.email.toLowerCase()] = u.full_name || '';
    }
    return map;
  }, [data]);

  const userRows = useMemo(() => (data?.users || []).map((r) => ({
    key: r.user_email,
    label: nameByEmail[r.user_email] || r.user_email || 'Inconnu',
    sublabel: nameByEmail[r.user_email] ? r.user_email : '',
    count: r.count || 0,
    tokens: r.sum_tokens_total || 0,
    input: r.sum_tokens_input || 0,
    context: r.sum_tokens_context || 0,
    output: r.sum_tokens_output || 0
  })).sort((a, b) => b.tokens - a.tokens), [data, nameByEmail]);

  const filialeRows = useMemo(() => (data?.filiales || []).map((r) => ({
    key: r.filiale,
    label: r.filiale || 'Non renseignée',
    count: r.count || 0,
    tokens: r.sum_tokens_total || 0,
    input: r.sum_tokens_input || 0,
    context: r.sum_tokens_context || 0,
    output: r.sum_tokens_output || 0
  })).sort((a, b) => b.tokens - a.tokens), [data]);

  const totals = useMemo(() => (data?.users || []).reduce((acc, r) => ({
    tokens: acc.tokens + (r.sum_tokens_total || 0),
    input: acc.input + (r.sum_tokens_input || 0),
    context: acc.context + (r.sum_tokens_context || 0),
    output: acc.output + (r.sum_tokens_output || 0),
    searches: acc.searches + (r.count || 0)
  }), { tokens: 0, input: 0, context: 0, output: 0, searches: 0 }), [data]);

  const applyPreset = (id) => {
    const found = RANGE_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPreset(id);
    setRange(found.range());
  };

  const changeRange = (next) => {
    setRange(next);
    setPreset('custom');
  };

  const exportCsv = () => {
    const lines = ['Type;Nom;Recherches;Tokens;Entree;Contexte web;Sortie'];
    for (const r of filialeRows) {
      lines.push(`Filiale;${r.label};${r.count};${r.tokens};${r.input};${r.context};${r.output}`);
    }
    for (const r of userRows) {
      lines.push(`Utilisateur;${r.label}${r.sublabel ? ` (${r.sublabel})` : ''};${r.count};${r.tokens};${r.input};${r.context};${r.output}`);
    }
    lines.push(`Total;;${totals.searches};${totals.tokens};${totals.input};${totals.context};${totals.output}`);
    const csv = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tokens-${range.from || 'debut'}_${range.to || 'aujourdhui'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const composition = [
    { label: 'Prompt envoyé', value: totals.input, color: 'bg-primary' },
    { label: 'Contexte web', value: totals.context, color: 'bg-violet-500' },
    { label: 'Réponse du modèle', value: totals.output, color: 'bg-emerald-500' }
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate('/users')}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="font-bold text-lg flex items-center gap-2">
              <Zap className="w-5 h-5 text-primary" /> Statistiques IA
            </h1>
          </div>
          <Button variant="outline" className="gap-2" onClick={exportCsv} disabled={!userRows.length}>
            <Download className="w-4 h-4" /> Exporter (CSV)
          </Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-5">
        <UsageRangePicker
          range={range}
          preset={preset}
          onPreset={applyPreset}
          onRangeChange={changeRange}
        />

        {isLoading ? (
          <div className="flex justify-center py-24">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : isError ? (
          <div className="text-center py-20">
            <p className="text-lg font-medium mb-2">Impossible de charger les statistiques</p>
            <p className="text-sm text-muted-foreground mb-4">Une erreur est survenue pendant le calcul des tokens.</p>
            <Button variant="outline" className="gap-2" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4" /> Réessayer
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Kpi icon={Zap} label="Tokens consommés" value={fmt(totals.tokens)} tone="bg-primary/10 text-primary" />
              <Kpi icon={Search} label="Recherches" value={fmt(totals.searches)} tone="bg-emerald-100 text-emerald-600" />
              <Kpi icon={UsersIcon} label="Utilisateurs actifs" value={fmt(userRows.length)} tone="bg-sky-100 text-sky-600" />
              <Kpi icon={Store} label="Filiales concernées" value={fmt(filialeRows.length)} tone="bg-amber-100 text-amber-600" />
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              <UsageTable
                title="Par utilisateur"
                icon={UsersIcon}
                rows={userRows}
                sublabel
                emptyLabel="Aucune consommation sur cette période."
              />
              <UsageTable
                title="Par filiale"
                icon={Store}
                rows={filialeRows}
                emptyLabel="Aucune consommation sur cette période."
              />
            </div>

            <section className="bg-card rounded-2xl border border-border p-4">
              <h2 className="font-semibold text-sm mb-3">Composition des tokens</h2>
              <div className="h-3 w-full rounded-full bg-muted overflow-hidden flex">
                {composition.map((c) => (
                  <div
                    key={c.label}
                    className={c.color}
                    style={{ width: `${totals.tokens ? (c.value / totals.tokens) * 100 : 0}%` }}
                  />
                ))}
              </div>
              <div className="grid sm:grid-cols-3 gap-3 mt-3">
                {composition.map((c) => (
                  <div key={c.label} className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${c.color} shrink-0`} />
                    <span className="text-xs text-muted-foreground flex-1">{c.label}</span>
                    <span className="text-sm font-semibold tabular-nums">{fmt(c.value)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                Les tokens sont comptés sur les textes réellement envoyés et reçus (prompt, réponse). Le contexte
                renvoyé par la recherche internet n’étant pas communiqué par le fournisseur, il est compté au forfait
                de 1 500 tokens par recherche. Chaque recherche est enregistrée avec son auteur, sa filiale et sa date.
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}