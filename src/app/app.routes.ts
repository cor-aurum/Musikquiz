import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Musikquiz',
    loadComponent: () => import('./pages/home/home').then((m) => m.HomePage),
  },
  {
    path: 'katalog',
    title: 'Fragenkatalog · Musikquiz',
    loadComponent: () => import('./pages/catalog/catalog').then((m) => m.CatalogPage),
  },
  {
    path: 'quiz/:id',
    title: 'Quiz zusammenstellen · Musikquiz',
    loadComponent: () => import('./pages/setup/setup').then((m) => m.SetupPage),
  },
  {
    path: 'quiz/:id/auswertung',
    title: 'Auswertung · Musikquiz',
    loadComponent: () => import('./pages/evaluation/evaluation').then((m) => m.EvaluationPage),
  },
  {
    path: 'quiz/:id/rangliste',
    title: 'Rangliste · Musikquiz',
    loadComponent: () => import('./pages/ranking/ranking').then((m) => m.RankingPage),
  },
  { path: '**', redirectTo: '' },
];
