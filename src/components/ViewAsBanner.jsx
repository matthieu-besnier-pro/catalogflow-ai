import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useEffectiveUser } from '@/lib/ViewAsContext';
import { Eye, X } from 'lucide-react';

export default function ViewAsBanner() {
  const { user, isSimulating, stopViewAs } = useEffectiveUser();
  const navigate = useNavigate();
  if (!isSimulating) return null;

  const label = user?.full_name || user?.email || 'un utilisateur';

  return (
    <div className="sticky top-0 z-50 text-white" style={{ background: '#b45309' }}>
      <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 min-w-0">
          <Eye className="w-4 h-4 shrink-0" />
          <span className="truncate">
            Vous voyez l’application <strong>en tant que {label}</strong>
            <span className="hidden sm:inline"> — vue simulée, aucune modification de son compte.</span>
          </span>
        </span>
        <button
          onClick={() => { stopViewAs(); navigate('/users'); }}
          className="shrink-0 inline-flex items-center gap-1.5 bg-white/20 hover:bg-white/30 transition rounded-md px-2.5 py-1 font-medium"
        >
          <X className="w-3.5 h-3.5" /> Quitter
        </button>
      </div>
    </div>
  );
}
