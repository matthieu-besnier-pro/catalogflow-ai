import React from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarDays } from "lucide-react";

const localIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };

export const RANGE_PRESETS = [
  { id: '7d', label: '7 jours', range: () => ({ from: localIso(daysAgo(6)), to: localIso(new Date()) }) },
  { id: '30d', label: '30 jours', range: () => ({ from: localIso(daysAgo(29)), to: localIso(new Date()) }) },
  {
    id: 'month', label: 'Ce mois',
    range: () => {
      const now = new Date();
      return { from: localIso(new Date(now.getFullYear(), now.getMonth(), 1)), to: localIso(now) };
    }
  },
  {
    id: 'prev', label: 'Mois dernier',
    range: () => {
      const now = new Date();
      return {
        from: localIso(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        to: localIso(new Date(now.getFullYear(), now.getMonth(), 0))
      };
    }
  },
  { id: 'all', label: 'Tout', range: () => ({ from: '', to: '' }) }
];

export const defaultRange = () => RANGE_PRESETS[1].range();

export default function UsageRangePicker({ range, preset, onPreset, onRangeChange }) {
  return (
    <section className="bg-card rounded-2xl border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium flex items-center gap-1.5 mr-1">
          <CalendarDays className="w-4 h-4 text-muted-foreground" /> Période
        </span>
        {RANGE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onPreset(p.id)}
            className={`text-xs px-2.5 py-1 rounded-full border transition ${
              preset === p.id
                ? 'bg-primary/10 text-primary border-primary/30'
                : 'bg-transparent text-muted-foreground border-border hover:border-primary/40'
            }`}
          >
            {p.label}
          </button>
        ))}

        <div className="flex items-center gap-2 ml-auto">
          <Label htmlFor="range-from" className="text-xs text-muted-foreground">Du</Label>
          <Input
            id="range-from"
            type="date"
            value={range.from}
            max={range.to || undefined}
            onChange={(e) => onRangeChange({ ...range, from: e.target.value })}
            className="h-9 w-[150px] text-sm"
          />
          <Label htmlFor="range-to" className="text-xs text-muted-foreground">au</Label>
          <Input
            id="range-to"
            type="date"
            value={range.to}
            min={range.from || undefined}
            onChange={(e) => onRangeChange({ ...range, to: e.target.value })}
            className="h-9 w-[150px] text-sm"
          />
        </div>
      </div>
    </section>
  );
}