import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, UserPlus, LogIn, CheckCircle2, AlertTriangle } from "lucide-react";

export const INVITE_KEY = "cf_invite_code";

export default function InvitePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const code = (params.get("code") || "").trim();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (code) {
      try { localStorage.setItem(INVITE_KEY, code); setSaved(true); } catch { setSaved(true); }
    }
  }, [code]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "linear-gradient(145deg,#0a2f73 0%,#06204f 55%,#04163a 100%)" }}>
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-6 text-white">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center ring-1 ring-white/20" style={{ background: "rgba(255,255,255,.12)" }}>
            <Sparkles className="w-5 h-5" style={{ color: "#ffbc00" }} />
          </div>
          <span className="font-bold text-xl tracking-tight">CatalogIA</span>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-7 text-center">
          {!code ? (
            <>
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 mb-4">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <h1 className="text-xl font-bold text-slate-800">Lien d’invitation invalide</h1>
              <p className="text-sm text-slate-500 mt-2">Ce lien ne contient pas de code d’invitation. Demandez un nouveau lien à votre administrateur.</p>
            </>
          ) : (
            <>
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4" style={{ background: "#eef2ff", color: "#003780" }}>
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h1 className="text-2xl font-bold text-slate-800">Vous êtes invité·e&nbsp;!</h1>
              <p className="text-sm text-slate-500 mt-2">
                Créez votre compte pour accéder à <strong>CatalogIA</strong> et générer vos affiches promo.
                {saved && <span className="block mt-1 text-emerald-600">Votre invitation sera appliquée automatiquement.</span>}
              </p>

              <div className="mt-6 space-y-3">
                <Button className="w-full h-12 text-base gap-2" onClick={() => navigate("/register")}>
                  <UserPlus className="w-5 h-5" /> Créer mon compte
                </Button>
                <Button variant="outline" className="w-full h-12 text-base gap-2" onClick={() => navigate("/login")}>
                  <LogIn className="w-5 h-5" /> J’ai déjà un compte
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
