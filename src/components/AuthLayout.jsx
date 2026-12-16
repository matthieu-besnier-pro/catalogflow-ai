import React from "react";
import { Sparkles, Search, Wand2, Printer, PlayCircle } from "lucide-react";

const FEATURES = [
  { icon: Search, text: "Trouvez un produit avec sa seule référence" },
  { icon: Wand2, text: "L'IA remplit la fiche : visuel, descriptif, infos" },
  { icon: Printer, text: "Affiche promo prête à imprimer en un clic" },
];

/* Mini-affiche décorative (évoque le rendu réel : marine + or) */
function PosterMock() {
  return (
    <div className="relative w-[230px] rotate-[-4deg] rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 overflow-hidden select-none">
      {/* En-tête */}
      <div className="relative px-4 pt-3 pb-2" style={{ background: "#ffffff" }}>
        <div className="text-[13px] font-extrabold leading-none" style={{ color: "#003780" }}>GONNIN<span style={{ color: "#ffbc00" }}>·</span>DURIS</div>
      </div>
      <div className="px-4 py-1 text-center text-[9px] font-bold tracking-wide text-white" style={{ background: "#003780" }}>
        OFFRE SPÉCIALE MAGASIN
      </div>
      {/* Corps */}
      <div className="px-4 pt-3 pb-1 text-center">
        <div className="text-[8px] font-semibold" style={{ color: "#003780" }}>GYS</div>
        <div className="text-[13px] font-extrabold leading-tight" style={{ color: "#003780" }}>POSTE À SOUDER</div>
        <div className="text-[7px] text-slate-500 mt-0.5">200 A PFC • MMA et TIG Lift</div>
        {/* Produit + badge */}
        <div className="relative mt-2 mb-1 flex items-center justify-center">
          <div className="w-20 h-16 rounded-lg bg-slate-100 flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-slate-300" />
          </div>
          <div className="absolute -right-1 top-1 w-11 h-11 rounded-full flex items-center justify-center text-[11px] font-extrabold shadow"
            style={{ background: "#ffbc00", color: "#003780" }}>−15%</div>
        </div>
      </div>
      {/* Prix */}
      <div className="px-4 pt-2 pb-3 text-center text-white" style={{ background: "#003780" }}>
        <div className="text-[9px] line-through opacity-80">440 € HT</div>
        <div className="leading-none"><span className="text-3xl font-extrabold">374</span><span className="text-sm font-bold align-top" style={{ color: "#ffbc00" }}> €</span></div>
      </div>
    </div>
  );
}

export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.1fr_1fr] bg-background">
      {/* ── Panneau de marque ── */}
      <aside
        className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12 xl:p-16 text-white"
        style={{ background: "linear-gradient(145deg,#0a2f73 0%,#06204f 55%,#04163a 100%)" }}
      >
        {/* Décor : halos + grille */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -top-28 -right-24 w-[26rem] h-[26rem] rounded-full blur-3xl" style={{ background: "rgba(255,188,0,.12)" }} />
          <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full blur-3xl" style={{ background: "rgba(255,255,255,.08)" }} />
          <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(#fff 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
        </div>

        {/* Logo */}
        <div className="relative flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center ring-1 ring-white/20" style={{ background: "rgba(255,255,255,.12)" }}>
            <Sparkles className="w-5 h-5" style={{ color: "#ffbc00" }} />
          </div>
          <span className="font-bold text-xl tracking-tight">CatalogIA</span>
        </div>

        {/* Accroche + aperçu */}
        <div className="relative flex items-center gap-10">
          <div className="max-w-sm">
            <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full mb-5" style={{ background: "rgba(255,188,0,.15)", color: "#ffd466" }}>
              Outil interne · GDMA
            </span>
            <h2 className="text-3xl xl:text-4xl font-extrabold leading-tight tracking-tight">
              Vos affiches promo,<br />créées en 2 minutes.
            </h2>
            <p className="mt-4 text-white/70 leading-relaxed">
              Une référence, et l'IA trouve le produit, le visuel et les infos.
              Vous validez le prix, vous imprimez.
            </p>
            <ul className="mt-8 space-y-3.5">
              {FEATURES.map((f) => (
                <li key={f.text} className="flex items-center gap-3">
                  <span className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ring-1 ring-white/15" style={{ background: "rgba(255,255,255,.1)" }}>
                    <f.icon className="w-4 h-4" style={{ color: "#ffbc00" }} />
                  </span>
                  <span className="text-sm text-white/85">{f.text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden xl:block shrink-0"><PosterMock /></div>
        </div>

        <p className="relative text-xs text-white/45">
          © {new Date().getFullYear()} CatalogIA — Gonnin Duris · Agri Montauban · Aprolia · Migaud · Sicloe · Socoteam · Agri Santerre
        </p>
      </aside>

      {/* ── Formulaire ── */}
      <main className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          {/* Logo compact (mobile) */}
          <div className="flex items-center justify-center gap-2.5 mb-8 lg:hidden">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-xl tracking-tight text-foreground">CatalogIA</span>
          </div>

          <div className="text-center mb-8">
            {Icon && (
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 text-primary mb-4">
                <Icon className="w-7 h-7" aria-hidden="true" />
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">{title}</h1>
            {subtitle && <p className="text-muted-foreground mt-2">{subtitle}</p>}
          </div>

          <div className="bg-card rounded-2xl shadow-xl shadow-primary/5 border border-border p-6 sm:p-8">
            {children}
          </div>

          {footer && <p className="text-center text-sm text-muted-foreground mt-6">{footer}</p>}

          {/* Vitrine publique : on laisse toujours une porte vers la présentation */}
          <p className="text-center mt-5">
            <a
              href="/decouvrir"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              <PlayCircle className="w-4 h-4" />
              Découvrir l’outil en 2 minutes
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
