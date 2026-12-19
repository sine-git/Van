import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="container topbar-inner">
        <a routerLink="/" class="brand" (click)="closeMenu()">
          <img src="assets/logo-mark.png" alt="Hawa Djeman Prestige" class="brand-logo" />
          <div class="brand-text">
            <div class="brand-name">HAWA DJEMAN</div>
            <div class="brand-sub">PRESTIGE • COMPLEXE ÉVÉNEMENTIEL</div>
          </div>
        </a>

        <button
          type="button"
          class="menu-toggle"
          [attr.aria-expanded]="menuOpen"
          aria-label="Ouvrir le menu"
          (click)="menuOpen = !menuOpen"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <nav class="nav-links" [class.open]="menuOpen">
          <a
            routerLink="/"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: true }"
            (click)="closeMenu()"
          >
            Accueil
          </a>
          <a
            routerLink="/reserver"
            routerLinkActive="active"
            class="nav-cta"
            (click)="closeMenu()"
          >
            Réserver
          </a>
          <a routerLink="/mes-reservations" routerLinkActive="active" (click)="closeMenu()">
            Mes réservations
          </a>
          <a routerLink="/gestion" routerLinkActive="active" (click)="closeMenu()">
            Espace gestion
          </a>
        </nav>
      </div>
    </header>

    <main>
      <router-outlet></router-outlet>
    </main>

    <footer class="footer">
      <div class="container footer-inner">
        <span>Hawa Djeman Prestige — Sis à Kalaban Adékéné, Bamako</span>
        <span>Tél : 70 65 25 65 • hawadjemanprestige&#64;gmail.com</span>
      </div>
    </footer>
  `,
  styles: [`
    .topbar {
      background: var(--hdp-emerald);
      color: #fff;
      border-bottom: 3px solid var(--hdp-gold);
      position: sticky;
      top: 0;
      z-index: 30;
    }
    .topbar-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      min-height: 70px;
      gap: 12px;
      position: relative;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
      color: inherit;
      min-width: 0;
    }
    .brand-logo {
      height: 44px;
      width: auto;
      border-radius: 6px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .brand-text {
      min-width: 0;
    }
    .brand-name {
      font-family: var(--font-display);
      font-weight: 700;
      letter-spacing: 1.6px;
      color: var(--hdp-gold);
      font-size: 16px;
      white-space: nowrap;
    }
    .brand-sub {
      font-size: 9.5px;
      letter-spacing: 2px;
      color: #dce7e3;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .menu-toggle {
      display: none;
      flex-direction: column;
      justify-content: center;
      gap: 5px;
      width: 40px;
      height: 40px;
      background: rgba(197, 165, 90, 0.12);
      border: 1px solid rgba(197, 165, 90, 0.45);
      border-radius: 8px;
      cursor: pointer;
      padding: 8px;
      flex-shrink: 0;
    }
    .menu-toggle span {
      display: block;
      height: 2px;
      width: 100%;
      background: var(--hdp-gold);
      border-radius: 2px;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .nav-links a {
      color: #dce7e3;
      text-decoration: none;
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 13.5px;
      font-weight: 600;
      white-space: nowrap;
    }
    .nav-links a.nav-cta {
      background: var(--hdp-gold);
      color: var(--hdp-emerald);
    }
    .nav-links a.nav-cta:hover {
      background: #d5b870;
      color: var(--hdp-emerald);
    }
    .nav-links a.active:not(.nav-cta),
    .nav-links a:hover:not(.nav-cta) {
      background: rgba(197, 165, 90, 0.18);
      color: var(--hdp-gold);
    }
    @media (max-width: 768px) {
      .menu-toggle {
        display: flex;
      }
      .brand-sub {
        display: none;
      }
      .nav-links {
        display: none;
        position: absolute;
        top: 100%;
        left: -14px;
        right: -14px;
        background: var(--hdp-emerald);
        border-bottom: 3px solid var(--hdp-gold);
        flex-direction: column;
        align-items: stretch;
        padding: 12px 16px 16px;
        gap: 8px;
        box-shadow: 0 12px 24px rgba(0, 0, 0, 0.25);
      }
      .nav-links.open {
        display: flex;
      }
      .nav-links a {
        text-align: center;
        padding: 11px 14px;
      }
    }
    main {
      min-height: calc(100vh - 135px);
      padding: 28px 0 48px;
    }
    .footer {
      background: var(--hdp-emerald);
      color: #c7d5d0;
      font-size: 13px;
      padding: 18px 0;
    }
    .footer-inner {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    @media (max-width: 640px) {
      .footer-inner {
        justify-content: center;
        text-align: center;
      }
    }
  `],
})
export class AppComponent {
  menuOpen = false;

  closeMenu(): void {
    this.menuOpen = false;
  }
}
