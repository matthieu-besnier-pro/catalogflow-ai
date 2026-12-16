import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Sparkles, Clock, CheckCircle2, LogOut, Mail } from 'lucide-react';

const UserNotRegisteredError = () => {
  const { user, logout } = useAuth();
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(true);

  // Enregistre automatiquement la demande d'accès pour qu'un admin la voie
  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        await base44.functions.invoke('requestAccess', {
          email: user?.email || '',
          full_name: user?.full_name || '',
        });
        if (!cancel) setSent(true);
      } catch {
        if (!cancel) setSent(false);
      } finally {
        if (!cancel) setSending(false);
      }
    })();
    return () => { cancel = true; };
  }, [user]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'linear-gradient(145deg,#0a2f73 0%,#06204f 55%,#04163a 100%)' }}>
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-6 text-white">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center ring-1 ring-white/20" style={{ background: 'rgba(255,255,255,.12)' }}>
            <Sparkles className="w-5 h-5" style={{ color: '#ffbc00' }} />
          </div>
          <span className="font-bold text-xl tracking-tight">CatalogIA</span>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-7 text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 mb-4">
            <Clock className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Votre accès est en attente</h1>
          <p className="text-sm text-slate-500 mt-2">
            Votre compte est bien créé, mais il doit encore être autorisé par un administrateur
            avant de pouvoir utiliser l’outil.
          </p>

          {user?.email && (
            <p className="mt-4 inline-flex items-center gap-2 text-sm bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
              <Mail className="w-4 h-4 text-slate-400" /> {user.email}
            </p>
          )}

          <div className="mt-5 text-sm">
            {sending ? (
              <p className="text-slate-500">Envoi de votre demande…</p>
            ) : sent ? (
              <p className="inline-flex items-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                <CheckCircle2 className="w-4 h-4" /> Votre demande a été transmise à l’administrateur.
              </p>
            ) : (
              <p className="text-slate-500">
                Prévenez un administrateur pour qu’il vous donne l’accès.
              </p>
            )}
          </div>

          <p className="text-xs text-slate-400 mt-5">
            Dès que l’accès est accordé, reconnectez-vous : l’outil s’ouvrira directement.
          </p>

          <Button variant="outline" className="mt-5 gap-2" onClick={() => logout()}>
            <LogOut className="w-4 h-4" /> Se déconnecter
          </Button>
        </div>
      </div>
    </div>
  );
};

export default UserNotRegisteredError;
