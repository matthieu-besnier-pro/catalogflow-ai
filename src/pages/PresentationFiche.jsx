import React from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { appParams } from "@/lib/app-params";
import {
  Sparkles, ArrowRight, Search, Wand2, Percent, Printer, Image as ImageIcon,
  MousePointerClick, Layers, Database, CheckCircle2, Clock, HelpCircle,
  Link2, Copy, Check, ArrowLeft
} from "lucide-react";

const NAVY = "#003780";
const GOLD = "#ffbc00";

const STEPS = [
  {
    icon: Search,
    title: "1 · Saisissez la référence",
    desc: "La référence du produit et son fournisseur. C'est tout ce qu'on vous demande.",
  },
  {
    icon: Wand2,
    title: "2 · L'IA remplit l'affiche",
    desc: "Nom du produit, caractéristiques et photo officielle sont trouvés automatiquement.",
  },
  {
    icon: Percent,
    title: "3 · Indiquez vos prix",
    desc: "Prix initial et prix promo : la remise en % est calculée et affichée toute seule.",
  },
  {
    icon: Printer,
    title: "4 · Imprimez",
    desc: "Votre affiche en A4 pleine page, prête à poser en rayon. Ou en image pour le web.",
  },
];

const FEATURES = [
  { icon: ImageIcon, title: "La photo ne vous convient pas ?", desc: "Choisissez-en une autre dans une galerie, collez un lien, ou glissez simplement votre propre photo." },
  { icon: MousePointerClick, title: "Corrigez directement sur l'affiche", desc: "Cliquez sur un texte de l'affiche et modifiez-le. Le résultat change sous vos yeux." },
  { icon: Layers, title: "Plusieurs affiches d'un coup", desc: "Collez votre liste de références : toutes les affiches sont préparées, vous les relisez puis vous téléchargez tout." },
  { icon: Database, title: "L'outil apprend", desc: "Un produit déjà cherché est réutilisé instantanément. Une photo que vous corrigez reste corrigée pour tout le monde." },
  { icon: Sparkles, title: "À vos couleurs", desc: "Logo et charte de votre magasin appliqués automatiquement sur l'affiche." },
  { icon: Clock, title: "2 minutes, pas 20", desc: "Plus besoin de chercher une photo, de recopier un descriptif ou de refaire une mise en page." },
];

const FAQ = [
  { q: "Faut-il savoir se servir d'un logiciel de mise en page ?", a: "Non. Vous remplissez deux ou trois champs, l'affiche se construit toute seule. Aucune compétence informatique n'est nécessaire." },
  { q: "Et si l'IA se trompe de produit ou de photo ?", a: "Vous reprenez la main à tout moment : changer la photo (galerie, lien ou votre propre fichier), corriger un texte en cliquant dessus sur l'affiche, relancer une recherche." },
  { q: "L'affiche sort-elle bien en A4 ?", a: "Oui. L'impression est calibrée pour remplir une feuille A4 entière, sans marge. Vous pouvez aussi l'enregistrer en PDF ou en image haute définition." },
  { q: "Puis-je faire plusieurs affiches en même temps ?", a: "Oui. Collez une ligne par produit, l'outil prépare toutes les affiches. Vous pouvez corriger chacune avant de tout télécharger." },
];

export default function PresentationFiche({ showShareLink = false }) {
  const navigate = useNavigate();
  const [copied, setCopied] = React.useState(false);
  const publicLink = `${(appParams.appBaseUrl || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "")}/decouvrir`;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(publicLink); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { /* le champ reste sélectionnable */ }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* En-tête */}
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: NAVY }}>
              <Sparkles className="w-4 h-4" style={{ color: GOLD }} />
            </div>
            <span className="font-bold text-lg">CatalogIA</span>
          </div>
          {showShareLink ? (
            <button onClick={() => navigate("/")} className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Retour à l'accueil
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => navigate("/login")}>Se connecter</Button>
              <Button size="sm" className="gap-1.5" onClick={() => navigate("/register")}>
                Créer mon compte <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6">
        {/* Lien à partager (vue admin) */}
        {showShareLink && (
          <div className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4 flex flex-wrap items-center gap-3">
            <Link2 className="w-4 h-4 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Lien à envoyer à votre équipe</p>
              <p className="text-xs text-muted-foreground break-all">{publicLink}</p>
            </div>
            <Button size="sm" className="gap-1.5 shrink-0" onClick={copyLink}>
              {copied ? <><Check className="w-3.5 h-3.5" /> Copié</> : <><Copy className="w-3.5 h-3.5" /> Copier</>}
            </Button>
          </div>
        )}

        {/* Hero */}
        <section className="py-14 md:py-20">
          <div className="grid md:grid-cols-[1.15fr_auto] gap-10 items-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <div className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full mb-5"
                style={{ background: "rgba(0,55,128,.08)", color: NAVY }}>
                <Sparkles className="w-3 h-3" /> Affiches promo magasin
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-4 text-foreground">
                Votre affiche promo,<br />prête en 2 minutes.
              </h1>
              <p className="text-lg text-muted-foreground max-w-xl">
                Vous entrez une <strong className="text-foreground">référence produit</strong>.
                L'outil trouve le nom, les caractéristiques et la photo, applique la charte de votre magasin,
                et vous sortez une <strong className="text-foreground">affiche A4 prête à imprimer</strong>.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {!showShareLink && (
                  <>
                    <Button size="lg" className="gap-2 px-7 shadow-lg shadow-primary/25" onClick={() => navigate("/register")}>
                      Créer mon compte <ArrowRight className="w-4 h-4" />
                    </Button>
                    <Button size="lg" variant="outline" onClick={() => navigate("/login")}>
                      J'ai déjà un compte
                    </Button>
                  </>
                )}
              </div>
            </motion.div>

            {/* Mini-affiche */}
            <motion.div initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: .15 }}
              className="hidden md:block">
              <div className="w-[210px] rotate-[-4deg] rounded-xl bg-white shadow-2xl ring-1 ring-black/5 overflow-hidden">
                <div className="px-3 pt-3 pb-2 text-[12px] font-extrabold" style={{ color: NAVY }}>
                  VOTRE<span style={{ color: GOLD }}>·</span>MAGASIN
                </div>
                <div className="px-3 py-1 text-center text-[8px] font-bold text-white" style={{ background: NAVY }}>
                  OFFRE SPÉCIALE MAGASIN
                </div>
                <div className="px-3 pt-3 text-center">
                  <div className="text-[7px] font-semibold" style={{ color: NAVY }}>MARQUE</div>
                  <div className="text-[12px] font-extrabold leading-tight" style={{ color: NAVY }}>NOM DU PRODUIT</div>
                  <div className="text-[6px] text-slate-500 mt-0.5">Caractéristique • Caractéristique</div>
                  <div className="relative mt-2 mb-1 flex items-center justify-center">
                    <div className="w-20 h-16 rounded-lg bg-slate-100 flex items-center justify-center">
                      <ImageIcon className="w-6 h-6 text-slate-300" />
                    </div>
                    <div className="absolute -right-1 top-1 w-10 h-10 rounded-full flex items-center justify-center text-[10px] font-extrabold shadow"
                      style={{ background: GOLD, color: NAVY }}>−15%</div>
                  </div>
                </div>
                <div className="px-3 pt-2 pb-3 text-center text-white" style={{ background: NAVY }}>
                  <div className="text-[8px] line-through opacity-80">440 € HT</div>
                  <div className="leading-none">
                    <span className="text-3xl font-extrabold">374</span>
                    <span className="text-sm font-bold align-top" style={{ color: GOLD }}> €</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Étapes */}
        <section className="py-10">
          <h2 className="text-2xl font-bold text-center mb-8">Comment ça marche</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s, i) => (
              <motion.div key={s.title}
                initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }} transition={{ delay: i * .06 }}
                className="bg-card rounded-2xl border border-border p-5">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-3" style={{ background: NAVY }}>
                  <s.icon className="w-5 h-5" style={{ color: GOLD }} />
                </div>
                <h3 className="font-semibold text-foreground">{s.title}</h3>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Ce que vous pouvez faire */}
        <section className="py-10">
          <h2 className="text-2xl font-bold text-center mb-2">Vous gardez toujours la main</h2>
          <p className="text-center text-muted-foreground mb-8 max-w-2xl mx-auto">
            L'IA fait le travail de recherche, mais rien n'est figé : tout reste modifiable en un clic.
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-card rounded-xl border border-border p-5">
                <f.icon className="w-5 h-5 text-primary mb-2" />
                <h3 className="font-semibold text-sm text-foreground">{f.title}</h3>
                <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Avant / après */}
        <section className="py-8">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-border p-6 bg-card">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Avant</p>
              <ul className="text-sm text-muted-foreground space-y-1.5">
                <li>• Chercher une photo correcte sur internet</li>
                <li>• Recopier le descriptif et les prix</li>
                <li>• Refaire la mise en page à chaque fois</li>
                <li>• Un résultat différent selon qui la fait</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-primary/30 p-6 bg-primary/5">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">Avec CatalogIA</p>
              <ul className="text-sm text-foreground space-y-1.5">
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> Une référence suffit</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> Photo et infos trouvées pour vous</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> Mise en page automatique à votre charte</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /> Même qualité pour tout le monde</li>
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-10">
          <h2 className="text-2xl font-bold text-center mb-6">Questions fréquentes</h2>
          <div className="space-y-3 max-w-3xl mx-auto">
            {FAQ.map((item) => (
              <div key={item.q} className="bg-card rounded-xl border border-border p-5">
                <p className="font-semibold text-foreground flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-primary mt-1 shrink-0" />
                  {item.q}
                </p>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed pl-6">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA final */}
        <section className="pb-20">
          <div className="rounded-2xl p-8 md:p-10 text-center text-white"
            style={{ background: "linear-gradient(145deg,#0a2f73 0%,#06204f 55%,#04163a 100%)" }}>
            <h2 className="text-2xl md:text-3xl font-extrabold">Prêt à créer votre première affiche ?</h2>
            <p className="mt-2 text-white/75 max-w-xl mx-auto">
              Créez votre compte en une minute et accédez directement à l'outil.
            </p>
            {!showShareLink && (
              <>
                <Button size="lg" variant="secondary" className="mt-6 gap-2 px-7 text-base"
                  onClick={() => navigate("/register")}>
                  Créer mon compte et accéder à l'outil <ArrowRight className="w-4 h-4" />
                </Button>
                <p className="mt-3 text-sm text-white/70">
                  Vous avez déjà un compte ?{" "}
                  <button onClick={() => navigate("/login")} className="underline font-medium">Se connecter</button>
                </p>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
