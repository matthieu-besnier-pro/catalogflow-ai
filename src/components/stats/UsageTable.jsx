import React from 'react';

const fmt = (n) => (n || 0).toLocaleString('fr-FR');

export default function UsageTable({ title, icon: Icon, rows, emptyLabel, sublabel = false }) {
  const max = Math.max(1, ...rows.map((r) => r.tokens || 0));

  return (
    <section className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        {Icon && <Icon className="w-4 h-4 text-primary" />}
        <h2 className="font-semibold text-sm">{title}</h2>
        <span className="ml-auto text-xs text-muted-foreground">{rows.length}</span>
      </div>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="max-h-[430px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground sticky top-0 z-[1]">
              <tr>
                <th className="text-left font-medium px-4 py-2">Nom</th>
                <th className="text-right font-medium px-3 py-2 whitespace-nowrap">Recherches</th>
                <th className="text-right font-medium px-4 py-2 whitespace-nowrap">Tokens</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.key ?? i} className="border-t border-border/60">
                  <td className="px-4 py-2 min-w-0">
                    <p className="font-medium truncate">{r.label}</p>
                    {sublabel && r.sublabel && (
                      <p className="text-xs text-muted-foreground truncate">{r.sublabel}</p>
                    )}
                    <div className="h-1 mt-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.round(((r.tokens || 0) / max) * 100)}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-muted-foreground whitespace-nowrap">{fmt(r.count)}</td>
                  <td className="px-4 py-2 text-right tabular-nums font-semibold whitespace-nowrap">{fmt(r.tokens)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}