import { AfterViewInit, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Media } from '../../core/models';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RevealOnScrollDirective],
  template: `
    <!-- HERO VITRINE DYNAMIQUE AVEC VIDÉO & BARRE DE RÉSERVATION RAPIDE -->
    <section class="hero-showcase">
      <img
        *ngIf="heroImage as h"
        class="hero-video"
        [src]="h.url"
        [attr.srcset]="h.srcset"
        sizes="100vw"
        [alt]="h.texteAlt"
        fetchpriority="high"
      />
      <video
        *ngIf="!heroImage"
        #heroVideo
        class="hero-video"
        [src]="heroVideoUrl"
        [poster]="heroPoster"
        autoplay
        muted
        [muted]="true"
        loop
        playsinline
        preload="auto"
      ></video>
      <div class="hero-overlay"></div>

      <div class="container hero-inner">
        <div class="hero-content fade-up">
          <div class="hero-pill">
            <span class="pulse-dot"></span>
            <span>{{ content.heroEyebrow }}</span>
          </div>

          <h1>{{ content.heroTitle }}</h1>

          <div class="gold-divider" aria-hidden="true"></div>

          <p class="hero-lead">{{ content.heroSubtitle }}</p>

          <!-- Barre de réservation flottante façon hôtel de luxe -->
          <div class="quick-bar">
            <div class="quick-field">
              <label>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                Date souhaitée
              </label>
              <input type="date" [(ngModel)]="quickDate" />
            </div>

            <div class="quick-sep" aria-hidden="true"></div>

            <div class="quick-field">
              <label>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14"/></svg>
                Espace
              </label>
              <select [(ngModel)]="quickSpace">
                <option value="">Tous les espaces</option>
                <option value="SALLE">Salle Prestige</option>
                <option value="JARDIN">Jardin Prestige</option>
                <option value="PISCINE">Espace Piscine</option>
                <option value="SHOOTING">Shooting photo / vidéo</option>
              </select>
            </div>

            <button type="button" class="btn btn-gold quick-btn btn-glow" (click)="goQuickBooking()">
              Vérifier &amp; Réserver
              <span aria-hidden="true">→</span>
            </button>
          </div>

          <a href="#espaces" class="scroll-cue">
            <span>Découvrir nos espaces</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12l7 7 7-7"/></svg>
          </a>
        </div>
      </div>
    </section>

    <!-- BANDEAU CHIFFRES CLÉS -->
    <section class="stats-ribbon">
      <div class="container stats-grid">
        <div class="stat-item" appRevealOnScroll="up" [revealDelay]="0">
          <strong>3 Espaces</strong>
          <span>Salle, Jardin &amp; Shooting cumulables</span>
        </div>
        <div class="stat-item" appRevealOnScroll="up" [revealDelay]="90">
          <strong>800+ Invités</strong>
          <span>Capacité totale en privatisation</span>
        </div>
        <div class="stat-item" appRevealOnScroll="up" [revealDelay]="180">
          <strong>50 % Acompte</strong>
          <span>Date bloquée immédiatement</span>
        </div>
        <div class="stat-item" appRevealOnScroll="up" [revealDelay]="270">
          <strong>Mobile Money</strong>
          <span>Orange • Moov • Wave acceptés</span>
        </div>
      </div>
    </section>

    <!-- NOS ESPACES -->
    <section id="espaces" class="section-spaces">
      <div class="container">
        <div class="section-header" appRevealOnScroll="up">
          <span class="section-tag">NOS ESPACES &amp; PRESTATIONS</span>
          <h2>Des cadres modulables pour chaque moment fort</h2>
          <p>
            Réservez un bloc individuel ou combinez la Salle et le Jardin pour privatiser
            l'intégralité du complexe.
          </p>
        </div>

        <div class="spaces-showcase-grid">
          <article class="showcase-card featured-card" appRevealOnScroll="up" [revealDelay]="0">
            <div class="card-photo photo-salle">
              <img
                *ngIf="photo('SALLE') as p"
                [src]="p.miniature"
                [attr.srcset]="p.srcset"
                sizes="(max-width: 760px) 100vw, 400px"
                loading="lazy"
                alt="Salle Prestige"
                class="card-img"
              />
              <span class="photo-badge badge-gold">★ Le plus demandé</span>
              <span class="price-pill">1 500 000 FCFA</span>
              <div class="photo-placeholder-text" *ngIf="!photo('SALLE')">
                Salle Prestige
              </div>
            </div>
            <div class="card-body">
              <h3>Salle Prestige</h3>
              <p>
                Grande salle climatisée au standing raffiné pour vos mariages, dîners de gala,
                baptêmes et conférences.
              </p>
              <ul class="features-list">
                <li>Tables &amp; chaises incluses</li>
                <li>Décoration standard incluse</li>
                <li><strong>DJ &amp; Sono inclus</strong> (exclusivité Salle)</li>
              </ul>
              <a routerLink="/reserver" [queryParams]="{ space: 'SALLE' }" class="btn btn-emerald full-width">
                Réserver la Salle →
              </a>
            </div>
          </article>

          <article class="showcase-card" appRevealOnScroll="up" [revealDelay]="120">
            <div class="card-photo photo-jardin">
              <img
                *ngIf="photo('JARDIN') as p"
                [src]="p.miniature"
                [attr.srcset]="p.srcset"
                sizes="(max-width: 760px) 100vw, 400px"
                loading="lazy"
                alt="Jardin Prestige"
                class="card-img"
              />
              <span class="photo-badge">Plein air</span>
              <span class="price-pill">750 000 FCFA</span>
              <div class="photo-placeholder-text" *ngIf="!photo('JARDIN')">
                Jardin Prestige
              </div>
            </div>
            <div class="card-body">
              <h3>Jardin Prestige</h3>
              <p>
                Un cadre verdoyant et élégant en plein air pour vos cocktails, cérémonies
                d'accueil et réceptions sous les étoiles.
              </p>
              <ul class="features-list">
                <li>Tables &amp; chaises incluses</li>
                <li>Décoration standard incluse</li>
                <li>Cumulable avec la Salle Prestige</li>
              </ul>
              <a routerLink="/reserver" [queryParams]="{ space: 'JARDIN' }" class="btn btn-emerald full-width">
                Réserver le Jardin →
              </a>
            </div>
          </article>

          <article class="showcase-card" appRevealOnScroll="up" [revealDelay]="240">
            <div class="card-photo photo-shooting">
              <img
                *ngIf="photo('SHOOTING') as p"
                [src]="p.miniature"
                [attr.srcset]="p.srcset"
                sizes="(max-width: 760px) 100vw, 400px"
                loading="lazy"
                alt="Prestation Shooting"
                class="card-img"
              />
              <span class="photo-badge">Créneau dédié</span>
              <span class="price-pill">100 000 FCFA</span>
              <div class="photo-placeholder-text" *ngIf="!photo('SHOOTING')">
                Espace Shooting
              </div>
            </div>
            <div class="card-body">
              <h3>Prestation Shooting</h3>
              <p>
                Accédez aux décors prestigieux du complexe pour vos séances photos de mariage,
                portraits ou tournages vidéo.
              </p>
              <ul class="features-list">
                <li>Accès aux décors emblématiques</li>
                <li>Créneau horaire personnalisé</li>
                <li>Confirmation rapide en ligne</li>
              </ul>
              <a routerLink="/reserver" [queryParams]="{ space: 'SHOOTING' }" class="btn btn-emerald full-width">
                Réserver un Shooting →
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- SERVICES & EXPÉRIENCE -->
    <section class="section-services">
      <div class="container">
        <div class="section-header" appRevealOnScroll="up">
          <span class="section-tag">L'EXPÉRIENCE HAWA DJEMAN</span>
          <h2>Un accompagnement clé en main, sans stress</h2>
        </div>

        <div class="services-grid">
          <div class="service-box" appRevealOnScroll="up" [revealDelay]="0">
            <div class="service-head">
              <div class="service-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M2 18h20" />
                  <path d="M4 18a8 8 0 0 1 16 0" />
                  <path d="M12 6v4" />
                  <circle cx="12" cy="5" r="1" />
                </svg>
              </div>
              <span class="service-num">01</span>
            </div>
            <h3>Service Traiteur Sur-Mesure</h3>
            <p>
              Ajoutez notre service traiteur directement dans votre devis avec calcul transparent
              selon votre nombre d'invités.
            </p>
          </div>
          <div class="service-box" appRevealOnScroll="up" [revealDelay]="120">
            <div class="service-head">
              <div class="service-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                  <path d="m9 16 2 2 4-4" />
                </svg>
              </div>
              <span class="service-num">02</span>
            </div>
            <h3>Disponibilité Temps Réel</h3>
            <p>
              Consultez instantanément les blocs libres à votre date avec verrouillage sécurisé
              pendant votre paiement.
            </p>
          </div>
          <div class="service-box" appRevealOnScroll="up" [revealDelay]="240">
            <div class="service-head">
              <div class="service-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="5" y="2" width="14" height="20" rx="2" />
                  <path d="M12 18h.01" />
                  <path d="m9 11 2 2 4-4" />
                </svg>
              </div>
              <span class="service-num">03</span>
            </div>
            <h3>Paiement Mobile Money Souple</h3>
            <p>
              Réglez votre acompte de 50 % via Orange Money, Moov Money ou Wave — en une ou
              plusieurs tranches selon vos plafonds.
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- GALERIE CONFIGURABLE DEPUIS /admin -->
    <section class="section-gallery">
      <div class="container">
        <div class="section-header" appRevealOnScroll="up">
          <span class="section-tag">GALERIE DU COMPLEXE</span>
          <h2>Plongez dans notre atmosphère</h2>
          
        </div>

        <div class="gallery-grid" *ngIf="galerie.length > 0; else defaultGallery">
          <div
            *ngFor="let item of galerie; let i = index"
            class="gallery-slot has-photo"
            [class.slot-large]="i === 0"
            appRevealOnScroll="zoom"
            [revealDelay]="i * 80"
          >
            <img *ngIf="item.type === 'IMAGE'" [src]="i === 0 ? item.url : item.miniature" [attr.srcset]="item.srcset" [attr.sizes]="i === 0 ? '(max-width: 760px) 100vw, 50vw' : '(max-width: 760px) 100vw, 25vw'" [alt]="item.texteAlt || item.legende || 'Hawa Djeman Prestige'" loading="lazy" />
            <video *ngIf="item.type === 'VIDEO'" [src]="item.url" muted loop playsinline autoplay></video>
            <span class="gallery-caption" *ngIf="item.legende">{{ item.legende }}</span>
          </div>
        </div>

        <ng-template #defaultGallery>
          <div class="gallery-grid">
            <div class="gallery-slot slot-large" appRevealOnScroll="zoom" [revealDelay]="0"><span>Photo 1 — Vue d'ensemble</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="80"><span>Photo 2 — Salle décorée</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="160"><span>Photo 3 — Jardin illuminé</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="240"><span>Photo 4 — Réception &amp; Traiteur</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="320"><span>Photo 5 — Espace Shooting</span></div>
          </div>
        </ng-template>
      </div>
    </section>

    <!-- CTA FINAL -->
    <section class="cta-banner">
      <div class="container cta-inner" appRevealOnScroll="up">
        <div>
          <span class="section-tag-light">PRÊT À CRÉER L'ÉVÉNEMENT ?</span>
          <h2>Bloquez votre date dès aujourd'hui</h2>
          <p>
            Réservation en ligne en moins de 2 minutes ou assistance directe au
            <strong>70 65 25 65</strong>.
          </p>
        </div>
        <div class="cta-actions">
          <a routerLink="/reserver" class="btn btn-gold btn-lg btn-glow">
            Démarrer ma réservation →
          </a>
        </div>
      </div>
    </section>
  `,
  styles: [`
    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes pulseDot {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.45); opacity: 0.55; }
    }
    .fade-up { animation: fadeUp 0.65s ease-out both; }

    .hero-showcase {
      position: relative;
      overflow: hidden;
      background: #04241e;
      color: #ffffff;
      padding: clamp(64px, 9vw, 110px) 0 clamp(44px, 6vw, 72px);
      margin-top: -28px;
      min-height: clamp(560px, 82vh, 760px);
      display: flex;
      align-items: center;
    }
    .hero-video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      z-index: 0;
      filter: saturate(1.06) contrast(1.03);
    }
    .hero-overlay {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at center, rgba(4, 36, 30, 0.34) 0%, rgba(3, 24, 20, 0.78) 100%),
        linear-gradient(180deg, rgba(3, 24, 20, 0.65) 0%, rgba(4, 36, 30, 0.25) 45%, rgba(3, 24, 20, 0.88) 100%);
      z-index: 1;
    }
    .hero-inner { position: relative; z-index: 2; width: 100%; }
    .hero-content {
      max-width: 820px;
      margin: 0 auto;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 0;
    }

    .hero-pill {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 7px 16px;
      border-radius: 999px;
      background: rgba(4, 36, 30, 0.52);
      border: 1px solid rgba(212, 178, 102, 0.45);
      color: #f3dca2;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 2px;
      text-transform: uppercase;
      margin-bottom: 22px;
      backdrop-filter: blur(10px);
    }
    .pulse-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #e8c468;
      box-shadow: 0 0 10px rgba(232, 196, 104, 0.85);
      animation: pulseDot 2s infinite ease-in-out;
    }

    .hero-showcase h1 {
      font-size: clamp(2.1rem, 5.2vw, 3.65rem);
      font-weight: 600;
      line-height: 1.1;
      margin: 0;
      color: #ffffff;
      letter-spacing: -0.02em;
      text-shadow: 0 6px 28px rgba(0, 0, 0, 0.35);
    }
    .gold-divider {
      width: 68px;
      height: 2px;
      background: linear-gradient(90deg, transparent, #d9bc73, transparent);
      margin: 22px 0 20px;
    }
    .hero-lead {
      font-size: clamp(14.5px, 1.9vw, 16.5px);
      font-weight: 400;
      color: rgba(240, 247, 244, 0.88);
      line-height: 1.7;
      margin: 0 0 34px;
      max-width: 620px;
      text-shadow: 0 2px 12px rgba(0, 0, 0, 0.3);
    }
    .btn-lg { padding: 13px 26px; font-size: 14.5px; text-decoration: none; border-radius: 10px; }
    .btn-glow {
      box-shadow: 0 8px 26px rgba(197, 165, 90, 0.35);
    }
    .btn-glow:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 32px rgba(197, 165, 90, 0.52);
    }

    /* Barre de réservation flottante luxe */
    .quick-bar {
      width: 100%;
      max-width: 780px;
      display: grid;
      grid-template-columns: 1fr 1px 1.35fr auto;
      gap: 16px;
      align-items: center;
      background: rgba(5, 30, 25, 0.62);
      border: 1px solid rgba(212, 178, 102, 0.4);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      padding: 12px 14px 12px 22px;
      border-radius: 16px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      text-align: left;
    }
    .quick-sep {
      width: 1px;
      height: 36px;
      background: rgba(212, 178, 102, 0.28);
    }
    .quick-field label {
      display: flex;
      align-items: center;
      gap: 6px;
      color: #e4ca88;
      font-size: 10.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      margin-bottom: 4px;
    }
    .quick-field label svg {
      width: 13px;
      height: 13px;
      opacity: 0.9;
    }
    .quick-field input, .quick-field select {
      background: transparent;
      color: #ffffff;
      border: none;
      padding: 4px 0;
      height: 32px;
      font-size: 14.5px;
      font-weight: 500;
      color-scheme: dark;
    }
    .quick-field select option {
      background: #06251f;
      color: #ffffff;
    }
    .quick-field input:focus, .quick-field select:focus {
      box-shadow: none;
      outline: none;
    }
    .quick-btn {
      height: 50px;
      padding: 0 24px;
      white-space: nowrap;
      border-radius: 12px;
      font-size: 14px;
      letter-spacing: 0.2px;
    }
    .scroll-cue {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-top: 32px;
      color: rgba(243, 220, 162, 0.85);
      text-decoration: none;
      font-size: 12.5px;
      font-weight: 500;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      transition: color 0.2s ease, transform 0.2s ease;
    }
    .scroll-cue svg { width: 15px; height: 15px; }
    .scroll-cue:hover { color: #ffffff; transform: translateY(3px); }

    @media (max-width: 780px) {
      .quick-bar {
        grid-template-columns: 1fr;
        gap: 12px;
        padding: 16px;
      }
      .quick-sep {
        width: 100%;
        height: 1px;
      }
      .quick-btn { width: 100%; }
    }

    /* Bandeau chiffres clés */
    .stats-ribbon {
      background: #04241e;
      border-top: 1px solid rgba(197, 165, 90, 0.25);
      border-bottom: 3px solid var(--hdp-gold);
      color: #fff;
      padding: 20px 0;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      text-align: center;
    }
    @media (max-width: 768px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } }
    .stat-item strong {
      display: block;
      font-family: var(--font-display);
      font-size: 1.35rem;
      color: var(--hdp-gold);
    }
    .stat-item span { font-size: 12.5px; color: #c7d9d3; }

    .section-spaces, .section-gallery { padding: clamp(48px, 7vw, 76px) 0; }
    .section-services {
      padding: clamp(48px, 7vw, 76px) 0;
      background: #ffffff;
      border-top: 1px solid var(--hdp-border);
      border-bottom: 1px solid var(--hdp-border);
    }
    .section-header { text-align: center; max-width: 680px; margin: 0 auto 38px; }
    .section-tag {
      display: inline-block;
      font-size: 11px;
      letter-spacing: 2px;
      font-weight: 700;
      color: var(--hdp-gold-dark);
      background: rgba(197, 165, 90, 0.14);
      padding: 4px 12px;
      border-radius: 999px;
      margin-bottom: 10px;
    }
    .section-header h2 {
      margin: 0 0 10px;
      color: var(--hdp-emerald);
      font-size: clamp(1.6rem, 3.5vw, 2.2rem);
    }
    .section-header p { margin: 0; color: var(--hdp-muted); font-size: 14.5px; }

    .spaces-showcase-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
    }
    @media (max-width: 960px) { .spaces-showcase-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 640px) { .spaces-showcase-grid, .services-grid { grid-template-columns: 1fr; } }

    .showcase-card {
      background: #ffffff;
      border: 1px solid var(--hdp-border);
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      box-shadow: 0 6px 24px rgba(4, 36, 30, 0.06);
      transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
    }
    .showcase-card:hover {
      transform: translateY(-6px);
      border-color: var(--hdp-gold);
      box-shadow: 0 16px 36px rgba(4, 36, 30, 0.12);
    }
    .featured-card { border-color: rgba(197, 165, 90, 0.65); }
    .card-photo {
      height: 220px;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #f4e6c1;
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 1.2rem;
      overflow: hidden;
    }
    .card-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.4s ease;
    }
    .showcase-card:hover .card-img { transform: scale(1.06); }
    .photo-salle { background: linear-gradient(135deg, #04241e, #124d40); }
    .photo-jardin { background: linear-gradient(135deg, #0b3b2c, #245c43); }
    .photo-shooting { background: linear-gradient(135deg, #1d322c, #6e5927); }
    .photo-badge {
      position: absolute;
      top: 12px;
      left: 12px;
      z-index: 2;
      background: rgba(4, 36, 30, 0.85);
      border: 1px solid rgba(197, 165, 90, 0.7);
      color: var(--hdp-gold);
      padding: 4px 10px;
      border-radius: 999px;
      font-family: var(--font-sans);
      font-size: 11px;
      font-weight: 700;
    }
    .badge-gold { background: var(--hdp-gold); color: var(--hdp-emerald); border-color: var(--hdp-gold); }
    .price-pill {
      position: absolute;
      bottom: 12px;
      right: 12px;
      z-index: 2;
      background: rgba(4, 36, 30, 0.9);
      color: #fff;
      padding: 5px 12px;
      border-radius: 8px;
      font-family: var(--font-display);
      font-size: 14px;
      font-weight: 700;
      border-left: 3px solid var(--hdp-gold);
    }
    .card-body { padding: 22px; display: flex; flex-direction: column; flex: 1; }
    .card-body h3 { margin: 0 0 8px; color: var(--hdp-emerald); font-size: 1.35rem; }
    .card-body p { font-size: 13.5px; color: var(--hdp-muted); margin: 0 0 14px; }
    .features-list { margin: 0 0 20px; padding-left: 18px; font-size: 13px; color: var(--hdp-text); flex: 1; }
    .features-list li { margin-bottom: 6px; }
    .full-width { width: 100%; text-decoration: none; }

    .services-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
    @media (max-width: 900px) { .services-grid { grid-template-columns: 1fr; } }
    .service-box {
      min-width: 0;
      padding: 24px;
      border-radius: 14px;
      background: var(--hdp-ivory);
      border: 1px solid var(--hdp-border);
      border-top: 4px solid var(--hdp-gold);
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }
    .service-box:hover { transform: translateY(-4px); box-shadow: 0 10px 24px rgba(4, 36, 30, 0.07); }
    .service-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }
    .service-icon {
      width: 50px;
      height: 50px;
      border-radius: 12px;
      background: linear-gradient(135deg, #04241e, #0d3d33);
      border: 1px solid rgba(197, 165, 90, 0.55);
      color: var(--hdp-gold);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 6px 14px rgba(4, 36, 30, 0.14);
    }
    .service-icon svg {
      width: 24px;
      height: 24px;
    }
    .service-num {
      font-family: var(--font-display);
      font-size: 1.55rem;
      font-weight: 800;
      color: rgba(197, 165, 90, 0.45);
      line-height: 1;
    }
    .service-box h3 { margin: 0 0 8px; color: var(--hdp-emerald); }
    .service-box p { margin: 0; font-size: 13.5px; color: var(--hdp-muted); }

    .gallery-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
    .gallery-slot {
      position: relative;
      overflow: hidden;
      min-height: 180px;
      border-radius: 14px;
      background: linear-gradient(135deg, #0b332b, #04241e);
      border: 1px dashed rgba(197, 165, 90, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #e8d5a3;
      font-size: 13px;
      text-align: center;
      padding: 16px;
    }
    .gallery-slot.has-photo { border-style: solid; border-color: rgba(197, 165, 90, 0.4); padding: 0; }
    .gallery-slot img, .gallery-slot video { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.35s ease; }
    .gallery-slot.has-photo:hover img { transform: scale(1.06); }
    .gallery-caption {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      background: linear-gradient(transparent, rgba(4, 36, 30, 0.9));
      color: #fff;
      padding: 20px 14px 10px;
      font-size: 12.5px;
      font-weight: 500;
      text-align: left;
    }
    .slot-large { grid-column: span 2; grid-row: span 2; min-height: 374px; }
    @media (max-width: 800px) {
      .gallery-grid { grid-template-columns: repeat(2, 1fr); }
      .slot-large { grid-column: span 2; grid-row: span 1; min-height: 210px; }
    }
    @media (max-width: 480px) {
      .gallery-grid { grid-template-columns: 1fr; }
      .slot-large { grid-column: span 1; min-height: 190px; }
    }

    .cta-banner {
      background: radial-gradient(circle at right, #114c3f 0%, #04241e 70%);
      color: #fff;
      padding: 50px 0;
      border-top: 3px solid var(--hdp-gold);
      margin-bottom: -48px;
    }
    .cta-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }
    @media (max-width: 720px) {
      .cta-inner { text-align: center; justify-content: center; }
      .cta-actions, .cta-actions .btn { width: 100%; }
    }
    .section-tag-light { font-size: 11px; letter-spacing: 2px; color: var(--hdp-gold); font-weight: 700; }
    .cta-banner h2 { margin: 6px 0 8px; color: #fff; font-size: clamp(1.5rem, 3.5vw, 2.1rem); }
    .cta-banner p { margin: 0; color: #d0dfda; font-size: 14.5px; }
  `],
})
export class HomePageComponent implements OnInit, AfterViewInit {
  @ViewChild('heroVideo') heroVideo?: ElementRef<HTMLVideoElement>;

  quickDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  quickSpace = '';

  content = {
    heroEyebrow: 'KALABAN ADÉKÉNÉ • BAMAKO, MALI',
    heroTitle: "L'écrin d'exception pour vos événements inoubliables",
    heroSubtitle:
      "Mariages, baptêmes, galas, conférences ou shootings privés : découvrez les espaces modulables de Hawa Djeman Prestige, pensés pour allier raffinement, confort et sérénité.",
  };
  /** Vidéo par défaut tant qu'aucune bannière n'est configurée dans Gestion › Photos & vitrine. */
  heroVideoUrl = HomePageComponent.videoParDefaut();
  heroPoster = 'assets/media/hero-poster.jpg';

  /** 1080p sur grand écran avec une bonne connexion, 720p sur mobile ou en mode « économie de données ». */
  private static videoParDefaut(): string {
    const connexion = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const reseauLent = !!connexion?.saveData || /(^|-)2g|3g/.test(connexion?.effectiveType ?? '');
    const grandEcran = window.matchMedia('(min-width: 1024px)').matches && window.devicePixelRatio * window.innerWidth >= 1400;
    return grandEcran && !reseauLent ? 'assets/media/hero-bg-1080.mp4' : 'assets/media/hero-bg-720.mp4';
  }
  heroImage: Media | null = null;
  galerie: Media[] = [];
  private photosZones: Media[] = [];
  private photosTypes: Media[] = [];
  private zoneIds: Record<string, string> = {};
  private typeIds: Record<string, string> = {};

  constructor(
    private readonly api: ApiService,
    private readonly router: Router,
  ) { }

  ngOnInit(): void {
    this.api.site().subscribe({
      next: (site) => {
        this.content = { ...this.content, ...site.textes };
        const hero = site.hero[0];
        if (hero?.type === 'VIDEO') { this.heroVideoUrl = hero.url; this.heroPoster = ''; }
        this.heroImage = hero?.type === 'IMAGE' ? hero : null;
        this.galerie = site.galerie;
        this.photosZones = site.zones;
        this.photosTypes = site.typesEvenement;
        setTimeout(() => this.playHeroVideo(), 50);
      },
      error: () => { },
    });
    this.api.catalogue().subscribe({
      next: (c) => {
        this.zoneIds = Object.fromEntries(c.zones.map((z) => [z.code, z.id]));
        this.typeIds = Object.fromEntries(c.types.map((t) => [t.code, t.id]));
      },
      error: () => { },
    });
  }

  /** Première photo de l'espace (ou du type d'événement pour le shooting). */
  photo(code: string): Media | undefined {
    if (this.zoneIds[code]) return this.photosZones.find((m) => m.zoneId === this.zoneIds[code] && m.type === 'IMAGE');
    return this.photosTypes.find((m) => m.typeEvenementId === this.typeIds[code] && m.type === 'IMAGE');
  }

  ngAfterViewInit(): void {
    this.playHeroVideo();
  }

  goQuickBooking(): void {
    const queryParams: Record<string, string> = {};
    if (this.quickDate) queryParams['date'] = this.quickDate;
    if (this.quickSpace) queryParams['space'] = this.quickSpace;
    this.router.navigate(['/reserver'], { queryParams });
  }

  private playHeroVideo(): void {
    const video = this.heroVideo?.nativeElement;
    if (video) {
      video.muted = true;
      video.play().catch(() => { });
    }
  }
}
