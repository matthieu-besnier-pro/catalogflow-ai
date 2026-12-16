import { useEffect } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { base44 } from '@/api/base44Client';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import { Navigate } from 'react-router-dom';
import InvitePage, { INVITE_KEY } from '@/pages/InvitePage';
import { ViewAsProvider, useEffectiveUser } from '@/lib/ViewAsContext';
import ViewAsBanner from '@/components/ViewAsBanner';
import ErrorBoundary from '@/components/ErrorBoundary';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Home from '@/pages/Home';
import CatalogView from '@/pages/CatalogView';
import History from '@/pages/History';
import CatagriEditor from '@/pages/CatagriEditor';
import Presentation from '@/pages/Presentation';
import PresentationFiche from '@/pages/PresentationFiche';
import Users from '@/pages/Users';
import Statistiques from '@/pages/Statistiques';
import FicheProduit from '@/pages/FicheProduit';
import Referentiel from '@/pages/Referentiel';

// Applique une invitation (code stocké au clic sur le lien) une fois l'utilisateur connecté.
const InviteRedeemer = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) return;
    let code = null;
    try { code = localStorage.getItem(INVITE_KEY); } catch { /* ignore */ }
    if (!code) return;
    (async () => {
      try { await base44.functions.invoke('redeemInvitation', { code }); } catch { /* ignore */ }
      try { localStorage.removeItem(INVITE_KEY); } catch { /* ignore */ }
      navigate('/fiche-produit', { replace: true });
    })();
  }, [user, navigate]);
  return null;
};

const RoleLoader = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

// Réserve une route aux administrateurs ; un utilisateur standard est renvoyé vers la Fiche produit.
const AdminOnly = ({ children }) => {
  // On se base sur l'utilisateur « effectif » : en mode « Voir en tant que »,
  // l'admin est restreint exactement comme l'utilisateur simulé.
  const { user } = useEffectiveUser();
  // Tant que le rôle n'est pas connu, on n'affiche RIEN d'administrateur
  // (sinon un magasinier aperçoit l'outil d'enrichissement avant d'être redirigé).
  if (!user) return <RoleLoader />;
  if (user.role !== 'admin') return <Navigate to="/fiche-produit" replace />;
  return children;
};

// Page d'entrée : un admin arrive sur l'espace d'administration,
// un magasinier va directement sur son outil (Fiche produit).
const Landing = () => {
  const { isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const { user } = useEffectiveUser();

  // On attend de savoir si quelqu'un est connecté
  if (isLoadingAuth || !authChecked) return <RoleLoader />;

  // Visiteur sans compte : on lui montre l'outil pour lui donner envie de s'inscrire
  if (!isAuthenticated) return <PresentationFiche />;

  if (!user) return <RoleLoader />;
  return user.role === 'admin' ? <Home /> : <Navigate to="/fiche-produit" replace />;
};

// Pages consultables SANS compte (lien de présentation, lien d'invitation)
const PUBLIC_PATHS = [
  '/decouvrir', '/invite',
  '/login', '/register', '/forgot-password', '/reset-password',
];
const isPublicPath = (pathname) => {
  const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
  return PUBLIC_PATHS.some((p) => path.startsWith(p));
};

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const location = useLocation();
  const publicPage = isPublicPath(location.pathname);

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors — sauf sur les pages publiques, qui doivent
  // rester consultables par quelqu'un qui n'a pas encore de compte.
  if (authError && !publicPage) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Un visiteur qui arrive à la racine découvre l'outil (vitrine publique)
      // au lieu d'être envoyé directement sur l'écran de connexion.
      if (location.pathname === '/') return <PresentationFiche />;
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <>
    <InviteRedeemer />
    <ViewAsBanner />
    <ErrorBoundary key={location.pathname}>
    <Routes>
      <Route path="/invite" element={<InvitePage />} />
      {/* Page de présentation publique : lien à envoyer, se termine par « Créer mon compte » */}
      <Route path="/decouvrir" element={<PresentationFiche />} />
      {/* Racine : vitrine pour un visiteur, outil pour un compte connecté */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        {/* Ouvert à tous les comptes connectés */}
        <Route path="/fiche-produit" element={<FicheProduit />} />
        {/* Réservé aux administrateurs : les utilisateurs standard n'ont accès qu'à la Fiche produit */}
        <Route path="/presentation" element={<AdminOnly><PresentationFiche showShareLink /></AdminOnly>} />
        <Route path="/presentation-catalogue" element={<AdminOnly><Presentation /></AdminOnly>} />
        <Route path="/users" element={<AdminOnly><Users /></AdminOnly>} />
        <Route path="/statistiques" element={<AdminOnly><Statistiques /></AdminOnly>} />
        <Route path="/referentiel" element={<AdminOnly><Referentiel /></AdminOnly>} />
        <Route path="/catalog/:batchId" element={<AdminOnly><CatalogView /></AdminOnly>} />
        <Route path="/history" element={<AdminOnly><History /></AdminOnly>} />
        <Route path="/catagri" element={<AdminOnly><CatagriEditor /></AdminOnly>} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
    </ErrorBoundary>
    </>
  );
};


function App() {

  return (
    <AuthProvider>
      <ViewAsProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <AuthenticatedApp />
          </Router>
          <Toaster />
        </QueryClientProvider>
      </ViewAsProvider>
    </AuthProvider>
  )
}

export default App