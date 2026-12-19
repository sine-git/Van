import { Routes } from '@angular/router';
import { adminGuard, personnelGuard } from './core/auth.service';
import { HomePageComponent } from './features/public/home-page.component';

export const routes: Routes = [
  { path: '', component: HomePageComponent, title: 'Hawa Djeman Prestige — Complexe événementiel à Bamako' },
  { path: 'reserver', loadComponent: () => import('./features/public/reservation-page.component').then((m) => m.ReservationPageComponent), title: 'Réserver — Hawa Djeman Prestige' },
  { path: 'reservation/:id', loadComponent: () => import('./features/public/suivi-page.component').then((m) => m.SuiviPageComponent), title: 'Ma réservation — Hawa Djeman Prestige' },
  { path: 'mes-reservations', loadComponent: () => import('./features/public/espace-client-page.component').then((m) => m.EspaceClientPageComponent), title: 'Mes réservations — Hawa Djeman Prestige' },
  { path: 'gestion/connexion', loadComponent: () => import('./features/gestion/connexion-page.component').then((m) => m.ConnexionPageComponent), title: 'Connexion — Gestion' },
  {
    path: 'gestion',
    canActivate: [personnelGuard],
    loadComponent: () => import('./features/gestion/gestion-layout.component').then((m) => m.GestionLayoutComponent),
    title: 'Gestion — Hawa Djeman Prestige',
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'guichet' },
      { path: 'guichet', loadComponent: () => import('./features/gestion/guichet-page.component').then((m) => m.GuichetPageComponent) },
      { path: 'planning', loadComponent: () => import('./features/gestion/planning-page.component').then((m) => m.PlanningPageComponent) },
      { path: 'reservations', loadComponent: () => import('./features/gestion/reservations-page.component').then((m) => m.ReservationsPageComponent) },
      { path: 'a-percevoir', data: { aPercevoir: true }, loadComponent: () => import('./features/gestion/reservations-page.component').then((m) => m.ReservationsPageComponent) },
      { path: 'reservations/:id', loadComponent: () => import('./features/gestion/reservation-detail-page.component').then((m) => m.ReservationDetailPageComponent) },
      { path: 'caisse', loadComponent: () => import('./features/gestion/caisse-page.component').then((m) => m.CaissePageComponent) },
      { path: 'caisse/:id', canActivate: [adminGuard], loadComponent: () => import('./features/gestion/caisse-page.component').then((m) => m.CaissePageComponent) },
      {
        path: 'admin',
        canActivate: [adminGuard],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
          { path: 'tableau-de-bord', loadComponent: () => import('./features/gestion/admin/tableau-page.component').then((m) => m.TableauPageComponent) },
          { path: 'catalogue', loadComponent: () => import('./features/gestion/admin/catalogue-page.component').then((m) => m.CataloguePageComponent) },
          { path: 'medias', loadComponent: () => import('./features/gestion/admin/medias-page.component').then((m) => m.MediasPageComponent) },
          { path: 'parametres', loadComponent: () => import('./features/gestion/admin/parametres-page.component').then((m) => m.ParametresPageComponent) },
          { path: 'caisses', loadComponent: () => import('./features/gestion/admin/caisses-page.component').then((m) => m.CaissesPageComponent) },
          { path: 'utilisateurs', loadComponent: () => import('./features/gestion/admin/utilisateurs-page.component').then((m) => m.UtilisateursPageComponent) },
        ],
      },
    ],
  },
  { path: 'admin', redirectTo: 'gestion' },
  { path: '**', redirectTo: '' },
];
