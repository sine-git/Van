import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar" [class.sur-hero]="accueil && !defile && !menuOpen" [class.ouvert]="menuOpen">
      <div class="container topbar-inner">
        <a routerLink="/" class="brand" (click)="closeMenu()">
          <img src="assets/logo-mark.png" alt="Hawa Djeman Prestige" class="brand-logo" />
          <div class="brand-text">
            <div class="brand-name">HAWA DJEMAN</div>
            <div class="brand-sub">Prestige · Complexe événementiel</div>
          </div>
        </a>

        <button
          type="button"
          class="menu-toggle"
          [class.croix]="menuOpen"
          [attr.aria-expanded]="menuOpen"
          aria-label="Ouvrir le menu"
          (click)="menuOpen = !menuOpen"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <nav class="nav-links" [class.open]="menuOpen">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" (click)="closeMenu()">Accueil</a>
          <a routerLink="/mes-reservations" routerLinkActive="active" (click)="closeMenu()">Mes réservations</a>
          <a routerLink="/gestion" routerLinkActive="active" (click)="closeMenu()">Espace gestion</a>
          <a routerLink="/reserver" routerLinkActive="cta-on" class="nav-cta" (click)="closeMenu()">
            Réserver
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </a>
        </nav>
      </div>
    </header>
    <div class="voile" *ngIf="menuOpen" (click)="closeMenu()"></div>

    <main [class.main-accueil]="accueil">
      <router-outlet></router-outlet>
    </main>

    <footer class="footer">
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            <div class="brand">
              <img src="assets/logo-mark.png" alt="" class="brand-logo" />
              <div class="brand-text">
                <div class="brand-name">HAWA DJEMAN</div>
                <div class="brand-sub">Prestige · Complexe événementiel</div>
              </div>
            </div>
            <p>Salle, jardin et piscine pour vos mariages, baptêmes, galas, séminaires et shootings, à Kalaban Adékéné.</p>
            <div class="reseaux">
              <a href="https://www.facebook.com/profile.php?id=61597671825204" target="_blank" rel="noopener" aria-label="Hawa Djeman Prestige sur Facebook" title="Facebook">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z"/></svg>
              </a>
              <a href="https://www.instagram.com/hawadjemanprestige/" target="_blank" rel="noopener" aria-label="Hawa Djeman Prestige sur Instagram" title="Instagram">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/></svg>
              </a>
              <a href="https://www.linkedin.com/company/hawa-djeman-prestige/" target="_blank" rel="noopener" aria-label="Hawa Djeman Prestige sur LinkedIn" title="LinkedIn">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.9 8.8H4V20h2.9V8.8zM5.4 4a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4zM20 13.6c0-3-1.6-4.9-4.2-4.9-1.4 0-2.4.8-2.8 1.5V8.8h-2.8V20h2.9v-5.6c0-1.5.3-2.9 2.1-2.9 1.8 0 1.9 1.7 1.9 3V20H20v-6.4z"/></svg>
              </a>
            </div>
          </div>
          <div>
            <h4>Explorer</h4>
            <a routerLink="/">Accueil</a>
            <a routerLink="/reserver">Réserver une date</a>
            <a routerLink="/mes-reservations">Mes réservations</a>
          </div>
          <div>
            <h4>Contact</h4>
            <a href="tel:+22370652565">70 65 25 65</a>
            <a href="mailto:hawadjemanprestige&#64;gmail.com">hawadjemanprestige&#64;gmail.com</a>
            <span>Kalaban Adékéné, Bamako — Mali</span>
          </div>
        </div>
        <div class="footer-bas">
          <span>© {{ annee }} Hawa Djeman Prestige</span>
          <span>Paiement Orange Money · Moov Money · Wave</span>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    :host { display: flex; flex-direction: column; min-height: 100vh; }

    /* ───── En-tête en verre dépoli ───── */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      color: #fff;
      background: rgba(6, 32, 28, 0.82);
      backdrop-filter: saturate(160%) blur(18px);
      -webkit-backdrop-filter: saturate(160%) blur(18px);
      border-bottom: 1px solid rgba(197, 167, 95, 0.22);
      box-shadow: none;
      transition: background 0.45s var(--ease), border-color 0.45s var(--ease), box-shadow 0.45s var(--ease);
    }
    .topbar.sur-hero {
      background: transparent;
      border-bottom-color: transparent;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
    }
    .topbar-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      height: var(--header-h);
      gap: 12px;
      position: relative;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      text-decoration: none;
      color: inherit;
      min-width: 0;
    }
    .brand-logo {
      height: 42px;
      width: 42px;
      border-radius: 4px;
      object-fit: contain;
      flex-shrink: 0;
      box-shadow: 0 0 0 1px rgba(197, 167, 95, 0.35);
    }
    .brand-text { min-width: 0; }
    .brand-name {
      font-family: var(--font-display);
      font-weight: 500;
      letter-spacing: 0.3em;
      font-size: 14px;
      background: linear-gradient(120deg, #e9dbb3, #c5a75f 60%, #dcc792);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      white-space: nowrap;
    }
    .brand-sub {
      font-size: 9px;
      letter-spacing: 0.3em;
      text-transform: uppercase;
      color: rgba(226, 236, 232, 0.62);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .nav-links { display: flex; align-items: center; gap: 6px; }
    .nav-links a {
      position: relative;
      color: rgba(232, 240, 237, 0.8);
      text-decoration: none;
      padding: 9px 14px;
      border-radius: 2px;
      font-size: 11.5px;
      font-weight: 500;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      white-space: nowrap;
      transition: color 0.25s var(--ease), background 0.25s var(--ease);
    }
    .nav-links a:not(.nav-cta):hover { color: #fff; }
    .nav-links a.active:not(.nav-cta) { color: #fff; }
    /* Lien actif : un trait doré fin sous le texte. */
    .nav-links a:not(.nav-cta)::after {
      content: "";
      position: absolute;
      left: 14px;
      right: 14px;
      bottom: 4px;
      height: 1px;
      background: var(--hdp-gold);
      transform: scaleX(0);
      transition: transform 0.35s var(--ease);
    }
    .nav-links a:not(.nav-cta):hover::after, .nav-links a.active:not(.nav-cta)::after { transform: scaleX(1); }
    .nav-links a.nav-cta {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-left: 10px;
      padding: 11px 20px;
      font-weight: 600;
      color: #e9dbb3;
      border: 1px solid rgba(197, 167, 95, 0.75);
      background: transparent;
      transition: background 0.35s var(--ease), color 0.35s var(--ease), border-color 0.35s var(--ease);
    }
    .nav-cta svg { width: 14px; height: 14px; transition: transform 0.25s var(--ease); }
    .nav-links a.nav-cta:hover, .nav-links a.nav-cta.cta-on { background: var(--hdp-gold); border-color: var(--hdp-gold); color: #082823; }
    .nav-cta:hover svg { transform: translateX(3px); }

    /* Bouton menu (mobile) qui se change en croix */
    .menu-toggle {
      display: none;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 5px;
      width: 44px;
      height: 44px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(197, 167, 95, 0.35);
      border-radius: 4px;
      cursor: pointer;
      padding: 0;
      flex-shrink: 0;
    }
    .menu-toggle span {
      display: block;
      height: 2px;
      width: 18px;
      background: var(--hdp-gold-light);
      border-radius: 2px;
      transition: transform 0.3s var(--ease), opacity 0.2s;
    }
    .menu-toggle.croix span:nth-child(1) { transform: translateY(7px) rotate(45deg); }
    .menu-toggle.croix span:nth-child(2) { opacity: 0; }
    .menu-toggle.croix span:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }

    .voile { display: none; }

    @media (max-width: 820px) {
      .menu-toggle { display: flex; }
      .brand-sub { display: none; }
      .topbar.ouvert { background: rgba(6, 32, 28, 0.96); }
      .nav-links {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        right: 0;
        margin: 0 10px;
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
        padding: 12px;
        border-radius: 6px;
        background: rgba(8, 40, 35, 0.97);
        border: 1px solid rgba(197, 167, 95, 0.22);
        box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.7);
        opacity: 0;
        transform: translateY(-10px) scale(0.98);
        pointer-events: none;
        transition: opacity 0.3s var(--ease), transform 0.3s var(--ease);
      }
      .nav-links.open { opacity: 1; transform: none; pointer-events: auto; }
      .nav-links a { padding: 15px 16px; font-size: 12.5px; border-radius: 3px; }
      .nav-links a.active:not(.nav-cta) { background: rgba(255, 255, 255, 0.06); }
      .nav-links a:not(.nav-cta)::after { left: 16px; right: auto; width: 24px; bottom: 8px; }
      .nav-links a.nav-cta { margin: 6px 0 0; justify-content: center; padding: 14px; }
      .voile {
        display: block;
        position: fixed;
        inset: 0;
        z-index: 35;
        background: rgba(2, 16, 13, 0.45);
        backdrop-filter: blur(3px);
        -webkit-backdrop-filter: blur(3px);
        animation: voile 0.3s var(--ease) both;
      }
    }
    @keyframes voile { from { opacity: 0; } to { opacity: 1; } }

    main { flex: 1; min-height: 60vh; }
    /* Sur l'accueil la vidéo passe sous l'en-tête transparent. */
    main.main-accueil { margin-top: calc(-1 * var(--header-h)); }

    /* ───── Pied de page ───── */
    .footer {
      position: relative;
      overflow: hidden;
      background: radial-gradient(1200px 400px at 85% -10%, rgba(197, 167, 95, 0.07), transparent 60%), #051c18;
      color: rgba(214, 226, 222, 0.75);
      font-size: 14px;
      padding: 80px 0 32px;
    }
    .footer::before {
      content: "";
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 1px;
      background: linear-gradient(90deg, transparent, rgba(197, 167, 95, 0.6), transparent);
    }
    .footer-grid { display: grid; grid-template-columns: 1.6fr 1fr 1.2fr; gap: 40px; }
    .footer-brand p { max-width: 360px; margin: 18px 0 0; line-height: 1.7; }
    .footer h4 {
      margin: 4px 0 16px;
      color: var(--hdp-gold-light);
      font-size: 11px;
      font-weight: 500;
      letter-spacing: 0.3em;
      text-transform: uppercase;
    }
    .footer-grid > div:not(.footer-brand) { display: flex; flex-direction: column; gap: 10px; }
    .footer a { color: rgba(214, 226, 222, 0.8); text-decoration: none; transition: color 0.2s; width: fit-content; word-break: break-word; }
    .footer a:hover { color: var(--hdp-gold-light); }
    .reseaux { display: flex; gap: 12px; margin-top: 22px; }
    .footer .reseaux a {
      display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%;
      border: 1px solid rgba(197, 167, 95, 0.45); color: var(--hdp-gold-light);
      transition: background .25s, color .25s, border-color .25s;
    }
    .footer .reseaux a:hover { background: var(--hdp-gold); border-color: var(--hdp-gold); color: var(--hdp-emerald); }
    .reseaux svg { width: 17px; height: 17px; fill: currentColor; }
    .reseaux svg[fill="none"] { fill: none; }
    .footer-bas {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 48px;
      padding-top: 22px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      font-size: 11.5px;
      letter-spacing: 0.06em;
      color: rgba(214, 226, 222, 0.5);
    }
    @media (max-width: 760px) {
      .footer { padding-top: 48px; }
      .footer-grid { grid-template-columns: 1fr; gap: 28px; }
      .footer-bas { justify-content: center; text-align: center; }
    }
  `],
})
export class AppComponent {
  menuOpen = false;
  accueil = false;
  defile = false;
  readonly annee = new Date().getFullYear();

  constructor(router: Router) {
    router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      this.accueil = e.urlAfterRedirects.split(/[?#]/)[0] === '/';
      this.surDefilement();
    });
  }

  @HostListener('window:scroll')
  surDefilement(): void {
    this.defile = window.scrollY > 40;
  }

  /**
   * Ouvre le calendrier ou l'horloge dès le clic sur un champ date ou heure, et pas seulement sur sa petite icône.
   * Placé ici pour valoir sur toutes les pages, y compris les champs ajoutés plus tard.
   */
  @HostListener('document:click', ['$event.target'])
  ouvrirSelecteur(cible: EventTarget | null): void {
    if (!(cible instanceof HTMLInputElement) || !['date', 'datetime-local', 'time'].includes(cible.type)) return;
    if (cible.disabled || cible.readOnly) return;
    try {
      cible.showPicker();
    } catch {
      // Navigateur ancien ou ouverture refusée : le champ reste utilisable normalement.
    }
  }

  closeMenu(): void {
    this.menuOpen = false;
  }
}
