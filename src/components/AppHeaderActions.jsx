import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useEffectiveUser } from '@/lib/ViewAsContext';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Settings, LogOut, Users as UsersIcon, Database, BarChart3,
  BookOpen, KeyRound, ShieldCheck, User as UserIcon, FileText, Home as HomeIcon,
} from 'lucide-react';

/**
 * Actions communes d'en-tête : engrenage « Options » + bouton de déconnexion.
 * Masqué pendant une simulation « Voir en tant que » (le bandeau sert de sortie).
 */
export default function AppHeaderActions() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { user, isSimulating } = useEffectiveUser();
  const isAdmin = user?.role === 'admin';

  const label = user?.full_name || user?.email || 'Mon compte';

  return (
    <div className="flex items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" title="Options" aria-label="Options">
            <Settings className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <p className="text-sm font-semibold truncate">{label}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
            <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
              {isAdmin ? <><ShieldCheck className="w-3 h-3" /> Administrateur</> : <><UserIcon className="w-3 h-3" /> Utilisateur</>}
            </span>
          </DropdownMenuLabel>

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={() => navigate('/fiche-produit')}>
            <FileText className="w-4 h-4 mr-2" /> Affiches promo
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => navigate(isAdmin ? '/presentation' : '/decouvrir')}>
            <BookOpen className="w-4 h-4 mr-2" /> Comment ça marche
          </DropdownMenuItem>

          {isAdmin && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wide text-muted-foreground/70">
                Administration
              </DropdownMenuLabel>
              <DropdownMenuItem onClick={() => navigate('/')}>
                <HomeIcon className="w-4 h-4 mr-2" /> Espace d’administration
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/users')}>
                <UsersIcon className="w-4 h-4 mr-2" /> Utilisateurs
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/referentiel')}>
                <Database className="w-4 h-4 mr-2" /> Référentiel produits
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/statistiques')}>
                <BarChart3 className="w-4 h-4 mr-2" /> Statistiques
              </DropdownMenuItem>
            </>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => navigate('/forgot-password')}>
            <KeyRound className="w-4 h-4 mr-2" /> Modifier mon mot de passe
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => logout()} className="text-destructive focus:text-destructive">
            <LogOut className="w-4 h-4 mr-2" /> Se déconnecter
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Déconnexion directe — masquée pendant une simulation */}
      {!isSimulating && (
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={() => logout()}>
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Déconnexion</span>
        </Button>
      )}
    </div>
  );
}
