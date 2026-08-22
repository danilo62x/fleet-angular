import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  {
    path: 'login',
    loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent),
  },

  // Operação (guardada, layout com sidebar)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'veiculos',
        loadComponent: () => import('./pages/app/vehicles.component').then((m) => m.VehiclesPageComponent),
      },
      {
        path: 'veiculos/:slug',
        loadComponent: () =>
          import('./pages/app/vehicle-detail.component').then((m) => m.VehicleDetailPageComponent),
      },
      {
        path: 'motoristas',
        loadComponent: () => import('./pages/app/drivers.component').then((m) => m.DriversPageComponent),
      },
      {
        path: 'viagens',
        loadComponent: () => import('./pages/app/trips.component').then((m) => m.TripsPageComponent),
      },
      {
        path: 'manutencao',
        loadComponent: () => import('./pages/app/maintenance.component').then((m) => m.MaintenancePageComponent),
      },
      {
        path: 'abastecimento',
        loadComponent: () => import('./pages/app/fuel.component').then((m) => m.FuelPageComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },

  // Site público
  {
    path: '',
    loadComponent: () => import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent),
      },
      {
        path: 'recursos',
        loadComponent: () => import('./pages/public/features.component').then((m) => m.FeaturesPageComponent),
      },
      {
        path: 'frota',
        loadComponent: () => import('./pages/public/fleet.component').then((m) => m.FleetPageComponent),
      },
      {
        path: 'precos',
        loadComponent: () => import('./pages/public/pricing.component').then((m) => m.PricingPageComponent),
      },
      {
        path: 'contato',
        loadComponent: () => import('./pages/public/contact.component').then((m) => m.ContactPageComponent),
      },
    ],
  },

  // 404
  {
    path: '**',
    loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent),
  },
];
