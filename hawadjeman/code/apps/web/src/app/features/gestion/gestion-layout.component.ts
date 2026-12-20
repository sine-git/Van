import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';

interface Lien { lien: string; texte: string; icone: string; exact?: boolean }

/** Icônes au trait (24×24), une par entrée du menu. */
const ICONES: Record<string, string> = {
  plus: 'M12 5v14M5 12h14',
  calendrier: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  liste: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  horloge: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  caisse: 'M2 7h20v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM16 14h.01M2 7l3-4h14l3 4',
  graphique: 'M3 3v18h18M7 16v-5M12 16V8M17 16v-8',
  etiquette: 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01',
  image: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21',
  reglages: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  journal: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  personnes: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  sortie: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
};

@Component({
  selector: 'app-gestion-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="gestion">
      <aside class="side">
        <div class="moi">
          <span class="avatar">{{ initiales }}</span>
          <div>
            <strong>{{ auth.utilisateur?.nom }}</strong>
            <span>{{ auth.estAdmin ? 'Administrateur' : 'Caissière' }}</span>
          </div>
        </div>
        <nav>
          <span class="titre">Guichet</span>
          <a *ngFor="let l of guichet" [routerLink]="l.lien" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: !!l.exact }">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icone(l.icone)" /></svg>
            <span>{{ l.texte }}</span>
          </a>
          <ng-container *ngIf="auth.estAdmin">
            <span class="titre">Administration</span>
            <a *ngFor="let l of admin" [routerLink]="l.lien" routerLinkActive="on">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icone(l.icone)" /></svg>
              <span>{{ l.texte }}</span>
            </a>
          </ng-container>
        </nav>
        <button class="out" (click)="deconnecter()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icone('sortie')" /></svg>
          Se déconnecter
        </button>
      </aside>
      <section class="contenu"><router-outlet></router-outlet></section>
    </div>
  `,
  styles: [`
    .gestion { display: grid; grid-template-columns: 264px minmax(0, 1fr); min-height: calc(100vh - var(--header-h)); }
    .side {
      position: sticky;
      top: var(--header-h);
      align-self: start;
      height: calc(100vh - var(--header-h));
      overflow-y: auto;
      background: linear-gradient(180deg, #ffffff, #fbfaf6);
      border-right: 1px solid var(--hdp-border);
      padding: 20px 14px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .moi {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: 16px;
      background: var(--hdp-surface-2);
      border: 1px solid var(--hdp-border);
    }
    .moi div { display: grid; min-width: 0; }
    .moi strong { font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .moi div span { font-size: 12px; color: var(--hdp-muted); }
    .avatar {
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      display: grid;
      place-items: center;
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 14px;
      color: #1d1606;
      background: var(--hdp-gold-grad);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.4);
    }
    nav { display: grid; gap: 2px; }
    .titre {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: .12em;
      color: #8a9893;
      padding: 14px 12px 6px;
    }
    nav a, .out {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 12px;
      border-radius: 12px;
      color: #33433e;
      text-decoration: none;
      font-size: 14px;
      font-weight: 500;
      transition: background .2s var(--ease), color .2s var(--ease);
    }
    svg { width: 18px; height: 18px; flex-shrink: 0; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; opacity: .75; }
    nav a:hover { background: rgba(4, 36, 30, .05); color: var(--hdp-emerald); }
    nav a.on {
      background: var(--hdp-emerald-grad);
      color: #fff;
      box-shadow: 0 8px 20px -10px rgba(4, 36, 30, .8);
    }
    nav a.on svg { opacity: 1; stroke: var(--hdp-gold-light); }
    .out {
      margin-top: auto;
      border: 1px solid var(--hdp-border);
      background: #fff;
      cursor: pointer;
      font-family: inherit;
      justify-content: center;
    }
    .out:hover { border-color: #e2b4ad; color: #a61c1c; background: #fdf4f2; }
    .contenu { padding: 32px clamp(16px, 3.4vw, 44px) 64px; min-width: 0; animation: hdpPageIn .5s var(--ease) both; }
    @media (max-width: 900px) {
      .gestion { grid-template-columns: 1fr; }
      .side { position: static; height: auto; border-right: none; border-bottom: 1px solid var(--hdp-border); padding: 14px; }
      nav { display: flex; overflow-x: auto; gap: 6px; padding-bottom: 4px; scrollbar-width: none; }
      nav::-webkit-scrollbar { display: none; }
      .titre { display: none; }
      nav a { flex-shrink: 0; border: 1px solid var(--hdp-border); background: #fff; padding: 8px 12px; font-size: 13.5px; }
      .out { margin-top: 0; }
      .contenu { padding-top: 22px; }
    }
  `],
})
export class GestionLayoutComponent {
  readonly guichet: Lien[] = [
    { lien: '/gestion/guichet', texte: 'Nouvelle réservation', icone: 'plus' },
    { lien: '/gestion/planning', texte: 'Planning', icone: 'calendrier' },
    { lien: '/gestion/reservations', texte: 'Réservations', icone: 'liste', exact: true },
    { lien: '/gestion/a-percevoir', texte: 'À percevoir', icone: 'horloge' },
    { lien: '/gestion/caisse', texte: 'Ma caisse', icone: 'caisse' },
  ];
  readonly admin: Lien[] = [
    { lien: '/gestion/admin/tableau-de-bord', texte: 'Tableau de bord', icone: 'graphique' },
    { lien: '/gestion/admin/catalogue', texte: 'Espaces, prix & options', icone: 'etiquette' },
    { lien: '/gestion/admin/medias', texte: 'Photos & vitrine', icone: 'image' },
    { lien: '/gestion/admin/parametres', texte: 'Règles & fermetures', icone: 'reglages' },
    { lien: '/gestion/admin/caisses', texte: 'Caisses & journal', icone: 'journal' },
    { lien: '/gestion/admin/utilisateurs', texte: 'Utilisateurs', icone: 'personnes' },
  ];

  constructor(readonly auth: AuthService, private readonly router: Router) {}

  get initiales(): string {
    const nom = this.auth.utilisateur?.nom ?? '';
    return nom.split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]!.toUpperCase()).join('') || '•';
  }

  icone(nom: string): string {
    return ICONES[nom] ?? '';
  }

  deconnecter() {
    this.auth.deconnecterPersonnel();
    this.router.navigate(['/gestion/connexion']);
  }
}
