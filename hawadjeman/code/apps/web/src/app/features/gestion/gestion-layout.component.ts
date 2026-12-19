import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-gestion-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="gestion">
      <aside class="side">
        <div class="moi">
          <strong>{{ auth.utilisateur?.nom }}</strong>
          <span>{{ auth.estAdmin ? 'Administrateur' : 'Caissière' }}</span>
        </div>
        <nav>
          <span class="titre">Guichet</span>
          <a routerLink="/gestion/guichet" routerLinkActive="on">Nouvelle réservation</a>
          <a routerLink="/gestion/planning" routerLinkActive="on">Planning</a>
          <a routerLink="/gestion/reservations" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">Réservations</a>
          <a routerLink="/gestion/a-percevoir" routerLinkActive="on">À percevoir</a>
          <a routerLink="/gestion/caisse" routerLinkActive="on">Ma caisse</a>
          <ng-container *ngIf="auth.estAdmin">
            <span class="titre">Administration</span>
            <a routerLink="/gestion/admin/tableau-de-bord" routerLinkActive="on">Tableau de bord</a>
            <a routerLink="/gestion/admin/catalogue" routerLinkActive="on">Espaces, prix &amp; options</a>
            <a routerLink="/gestion/admin/medias" routerLinkActive="on">Photos &amp; vitrine</a>
            <a routerLink="/gestion/admin/parametres" routerLinkActive="on">Règles &amp; fermetures</a>
            <a routerLink="/gestion/admin/caisses" routerLinkActive="on">Caisses &amp; journal</a>
            <a routerLink="/gestion/admin/utilisateurs" routerLinkActive="on">Utilisateurs</a>
          </ng-container>
        </nav>
        <button class="btn btn-outline btn-sm out" (click)="deconnecter()">Se déconnecter</button>
      </aside>
      <section class="contenu"><router-outlet></router-outlet></section>
    </div>
  `,
  styles: [`
    .gestion { display: grid; grid-template-columns: 230px minmax(0, 1fr); min-height: calc(100vh - 73px); }
    .side { background: #fff; border-right: 1px solid var(--hdp-border); padding: 18px 14px; display: flex; flex-direction: column; gap: 14px; }
    .moi { display: grid; padding: 0 8px; }
    .moi span { font-size: 12px; color: var(--hdp-muted); }
    nav { display: grid; gap: 2px; }
    .titre { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--hdp-muted); padding: 12px 10px 4px; }
    nav a { padding: 8px 10px; border-radius: 8px; color: var(--hdp-text); text-decoration: none; font-size: 14px; font-weight: 500; }
    nav a:hover { background: #f1f4f3; }
    nav a.on { background: var(--hdp-emerald); color: #fff; }
    .out { margin-top: auto; }
    .contenu { padding: 22px clamp(14px, 3vw, 30px) 50px; min-width: 0; }
    @media (max-width: 860px) {
      .gestion { grid-template-columns: 1fr; }
      .side { border-right: none; border-bottom: 1px solid var(--hdp-border); }
      nav { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
      .titre { grid-column: 1 / -1; }
    }
  `],
})
export class GestionLayoutComponent {
  constructor(readonly auth: AuthService, private readonly router: Router) {}

  deconnecter() {
    this.auth.deconnecterPersonnel();
    this.router.navigate(['/gestion/connexion']);
  }
}
