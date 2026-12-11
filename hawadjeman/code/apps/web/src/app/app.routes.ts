import { Routes } from '@angular/router';
import { HomePageComponent } from './features/public/home-page.component';
import { BookingPageComponent } from './features/public/booking-page.component';
import { AdminDashboardComponent } from './features/admin/admin-dashboard.component';

export const routes: Routes = [
  { path: '', component: HomePageComponent },
  { path: 'reserver', component: BookingPageComponent },
  { path: 'admin', component: AdminDashboardComponent },
  { path: '**', redirectTo: '' },
];
