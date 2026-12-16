import React from 'react';

/**
 * Filet de sécurité : si une page plante, on affiche un message lisible
 * au lieu d'un écran blanc, et on laisse un moyen de repartir.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Visible dans la console du navigateur pour le diagnostic
    console.error('[CatalogIA] Erreur d’affichage :', error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="w-full max-w-lg bg-card border border-border rounded-2xl p-7 text-center shadow-sm">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 mb-4 text-2xl">
            !
          </div>
          <h1 className="text-xl font-bold text-foreground">Cette page n’a pas pu s’afficher</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Un problème technique est survenu sur cet écran. Vos données ne sont pas perdues.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={() => window.location.assign('/')}
              className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
            >
              Retour à l’accueil
            </button>
            <button
              onClick={() => window.location.reload()}
              className="h-10 px-4 rounded-lg border border-border text-sm font-medium hover:bg-muted"
            >
              Recharger la page
            </button>
          </div>

          <details className="mt-5 text-left">
            <summary className="text-xs text-muted-foreground cursor-pointer">Détail technique</summary>
            <pre className="mt-2 text-[11px] bg-muted rounded-lg p-3 overflow-auto max-h-40 whitespace-pre-wrap">
              {String(error?.message || error)}
            </pre>
          </details>
        </div>
      </div>
    );
  }
}
