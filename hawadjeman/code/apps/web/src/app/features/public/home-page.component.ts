import { AfterViewInit, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Media } from '../../core/models';
import { RevealOnScrollDirective } from '../../shared/directives/reveal-on-scroll.directive';
import { VisionneuseComponent } from '../../shared/visionneuse.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, RevealOnScrollDirective, VisionneuseComponent],
  template: `
    <!-- HÉROS : VIDÉO PLEIN ÉCRAN & RÉSERVATION RAPIDE -->
    <section class="hero">
      <img
        *ngIf="heroImage as h"
        class="hero-media"
        [src]="h.url"
        [attr.srcset]="h.srcset"
        sizes="100vw"
        [alt]="h.texteAlt"
        fetchpriority="high"
      />
      <video
        *ngIf="!heroImage"
        #heroVideo
        class="hero-media"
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
      <div class="hero-grain" aria-hidden="true"></div>

      <div class="container hero-inner">
        <div class="hero-content">
          <div class="hero-pill entree" style="--d: 0ms">{{ content.heroEyebrow }}</div>

          <h1 class="entree" style="--d: 120ms">
            <ng-container *ngFor="let morceau of titreHero"><span *ngIf="morceau.insecable; else texteLibre" class="insecable">{{ morceau.texte }}</span><ng-template #texteLibre>{{ morceau.texte }}</ng-template></ng-container>
          </h1>

          <span class="hero-filet entree" style="--d: 200ms" aria-hidden="true"></span>

          <p class="hero-lead entree" style="--d: 240ms">{{ content.heroSubtitle }}</p>

          <div class="quick-bar entree" style="--d: 360ms">
            <div class="quick-field">
              <label for="q-date">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                Date souhaitée
              </label>
              <input id="q-date" type="date" [(ngModel)]="quickDate" />
            </div>

            <div class="quick-field">
              <label for="q-espace">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14"/></svg>
                Espace
              </label>
              <select id="q-espace" [(ngModel)]="quickSpace">
                <option value="">Tous les espaces</option>
                <option value="SALLE">Salle Prestige</option>
                <option value="JARDIN">Jardin Prestige</option>
                <option value="PISCINE">Espace Piscine</option>
                <option value="SHOOTING">Shooting photo / vidéo</option>
              </select>
            </div>

            <button type="button" class="btn btn-gold quick-btn" (click)="goQuickBooking()">
              Vérifier la date
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </button>
          </div>
        </div>
      </div>

      <a href="#espaces" class="scroll-cue" aria-label="Découvrir nos espaces">
        <span class="trait"></span>
      </a>
    </section>

    <!-- CHIFFRES CLÉS (panneau flottant) -->
    <section class="container stats-wrap">
      <div class="stats-panel" appRevealOnScroll="up">
        <div class="stat-item">
          <strong>3</strong>
          <span><b>Espaces</b>Salle, jardin &amp; shooting cumulables</span>
        </div>
        <div class="stat-item">
          <strong>800<em>+</em></strong>
          <span><b>Invités</b>Capacité en privatisation totale</span>
        </div>
        <div class="stat-item">
          <strong>50<em>%</em></strong>
          <span><b>Acompte</b>Votre date bloquée tout de suite</span>
        </div>
        <div class="stat-item">
          <strong class="mm">
            <i style="background:#ff7900"></i><i style="background:#0066b3"></i><i style="background:#1dc4ff"></i>
          </strong>
          <span><b>Mobile Money</b>Orange · Moov · Wave</span>
        </div>
      </div>
    </section>

    <!-- NOS ESPACES -->
    <section id="espaces" class="section">
      <div class="container">
        <div class="section-header grand" appRevealOnScroll="up">
          <span class="section-tag">Nos espaces &amp; prestations</span>
          <h2>Des cadres modulables pour chaque moment fort</h2>
          <p>Réservez un espace ou combinez la Salle et le Jardin pour privatiser l'intégralité du complexe.</p>
        </div>

        <div class="spaces-grid">
          <article class="space-card featured" appRevealOnScroll="up" [revealDelay]="0">
            <div class="space-photo ph-salle">
              <img *ngIf="photo('SALLE') as p" [src]="p.miniature" [attr.srcset]="p.srcset" sizes="(max-width: 760px) 100vw, 400px" loading="lazy" alt="Salle Prestige" />
              <span class="ph-text" *ngIf="!photo('SALLE')">Salle Prestige</span>
              <span class="photo-badge gold">Le plus demandé</span>
              <span class="price-pill"><small>dès</small> 1 500 000 <small>FCFA</small></span>
            </div>
            <div class="space-body">
              <h3>Salle Prestige</h3>
              <p>Grande salle climatisée au standing raffiné pour vos mariages, dîners de gala, baptêmes et conférences.</p>
              <ul class="features">
                <li>Tables &amp; chaises incluses</li>
                <li>Décoration standard incluse</li>
                <li><strong>DJ &amp; sono inclus</strong> (exclusivité Salle)</li>
              </ul>
              <a routerLink="/reserver" [queryParams]="{ space: 'SALLE' }" class="space-cta">
                Réserver la Salle
                <span class="fleche" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
              </a>
            </div>
          </article>

          <article class="space-card" appRevealOnScroll="up" [revealDelay]="120">
            <div class="space-photo ph-jardin">
              <img *ngIf="photo('JARDIN') as p" [src]="p.miniature" [attr.srcset]="p.srcset" sizes="(max-width: 760px) 100vw, 400px" loading="lazy" alt="Jardin Prestige" />
              <span class="ph-text" *ngIf="!photo('JARDIN')">Jardin Prestige</span>
              <span class="photo-badge">Plein air</span>
              <span class="price-pill"><small>dès</small> 750 000 <small>FCFA</small></span>
            </div>
            <div class="space-body">
              <h3>Jardin Prestige</h3>
              <p>Un cadre verdoyant et élégant en plein air pour vos cocktails, cérémonies d'accueil et réceptions sous les étoiles.</p>
              <ul class="features">
                <li>Tables &amp; chaises incluses</li>
                <li>Décoration standard incluse</li>
                <li>Cumulable avec la Salle Prestige</li>
              </ul>
              <a routerLink="/reserver" [queryParams]="{ space: 'JARDIN' }" class="space-cta">
                Réserver le Jardin
                <span class="fleche" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
              </a>
            </div>
          </article>

          <article class="space-card" appRevealOnScroll="up" [revealDelay]="240">
            <div class="space-photo ph-shooting">
              <img *ngIf="photo('SHOOTING') as p" [src]="p.miniature" [attr.srcset]="p.srcset" sizes="(max-width: 760px) 100vw, 400px" loading="lazy" alt="Prestation Shooting" />
              <span class="ph-text" *ngIf="!photo('SHOOTING')">Espace Shooting</span>
              <span class="photo-badge">Créneau dédié</span>
              <span class="price-pill"><small>dès</small> 100 000 <small>FCFA</small></span>
            </div>
            <div class="space-body">
              <h3>Prestation Shooting</h3>
              <p>Accédez aux décors prestigieux du complexe pour vos séances photos de mariage, portraits ou tournages vidéo.</p>
              <ul class="features">
                <li>Accès aux décors emblématiques</li>
                <li>Créneau horaire personnalisé</li>
                <li>Confirmation rapide en ligne</li>
              </ul>
              <a routerLink="/reserver" [queryParams]="{ space: 'SHOOTING' }" class="space-cta">
                Réserver un Shooting
                <span class="fleche" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- L'EXPÉRIENCE -->
    <section class="section section-dark">
      <div class="orbe orbe-1" aria-hidden="true"></div>
      <div class="orbe orbe-2" aria-hidden="true"></div>
      <div class="container">
        <div class="section-header grand" appRevealOnScroll="up">
          <span class="section-tag">L'expérience Hawa Djeman</span>
          <h2>Un accompagnement clé en main, sans stress</h2>
          <p>De la demande de devis au jour J, tout se fait en ligne ou au guichet, en toute transparence.</p>
        </div>

        <div class="services-grid">
          <div class="service-box" appRevealOnScroll="up" [revealDelay]="0">
            <div class="service-head">
              <div class="service-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20" /><path d="M4 18a8 8 0 0 1 16 0" /><path d="M12 6v4" /><circle cx="12" cy="5" r="1" /></svg>
              </div>
              <span class="service-num">01</span>
            </div>
            <h3>Service traiteur sur mesure</h3>
            <p>Ajoutez notre service traiteur directement dans votre devis, avec un calcul transparent selon votre nombre d'invités.</p>
          </div>
          <div class="service-box" appRevealOnScroll="up" [revealDelay]="120">
            <div class="service-head">
              <div class="service-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="m9 16 2 2 4-4" /></svg>
              </div>
              <span class="service-num">02</span>
            </div>
            <h3>Disponibilité en temps réel</h3>
            <p>Consultez instantanément les créneaux libres à votre date, avec la date bloquée pour vous pendant le paiement.</p>
          </div>
          <div class="service-box" appRevealOnScroll="up" [revealDelay]="240">
            <div class="service-head">
              <div class="service-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M12 18h.01" /><path d="m9 11 2 2 4-4" /></svg>
              </div>
              <span class="service-num">03</span>
            </div>
            <h3>Paiement Mobile Money souple</h3>
            <p>Réglez votre acompte de 50 % via Orange Money, Moov Money ou Wave, en une ou plusieurs fois selon vos plafonds.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- GALERIE (configurable dans Gestion › Photos & vitrine) -->
    <section class="section">
      <div class="container">
        <div class="section-header grand" appRevealOnScroll="up">
          <span class="section-tag">Galerie du complexe</span>
          <h2>Plongez dans notre atmosphère</h2>
        </div>

        <div class="gallery-grid" *ngIf="galerie.length > 0; else defaultGallery">
          <div
            *ngFor="let item of galerie; let i = index"
            class="gallery-slot has-photo"
            [class.slot-large]="i === 0"
            appRevealOnScroll="zoom"
            [revealDelay]="i * 80"
            role="button"
            tabindex="0"
            [attr.aria-label]="'Agrandir : ' + (item.legende || 'photo ' + (i + 1))"
            (click)="photoOuverte = i"
            (keydown.enter)="photoOuverte = i"
          >
            <span class="loupe" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg></span>
            <img *ngIf="item.type === 'IMAGE'" [src]="i === 0 ? item.url : item.miniature" [attr.srcset]="item.srcset" [attr.sizes]="i === 0 ? '(max-width: 760px) 100vw, 50vw' : '(max-width: 760px) 100vw, 25vw'" [alt]="item.texteAlt || item.legende || 'Hawa Djeman Prestige'" loading="lazy" />
            <video *ngIf="item.type === 'VIDEO'" [src]="item.url" muted loop playsinline autoplay></video>
            <span class="gallery-caption" *ngIf="item.legende">{{ item.legende }}</span>
          </div>
        </div>

        <app-visionneuse [medias]="galerie" [(index)]="photoOuverte"></app-visionneuse>

        <ng-template #defaultGallery>
          <div class="gallery-grid">
            <div class="gallery-slot slot-large" appRevealOnScroll="zoom" [revealDelay]="0"><span>Vue d'ensemble</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="80"><span>Salle décorée</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="160"><span>Jardin illuminé</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="240"><span>Réception &amp; traiteur</span></div>
            <div class="gallery-slot" appRevealOnScroll="zoom" [revealDelay]="320"><span>Espace shooting</span></div>
          </div>
        </ng-template>
      </div>
    </section>

    <!-- APPEL À L'ACTION -->
    <section class="container cta-wrap">
      <div class="cta-card" appRevealOnScroll="up">
        <div class="cta-lueur" aria-hidden="true"></div>
        <div class="cta-texte">
          <span class="section-tag">Prêt à créer l'événement ?</span>
          <h2>Bloquez votre date dès aujourd'hui</h2>
          <p>Réservation en ligne en moins de 2 minutes, ou assistance directe au <a href="tel:+22370652565">70 65 25 65</a>.</p>
        </div>
        <a routerLink="/reserver" class="btn btn-gold btn-lg">
          Démarrer ma réservation
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </a>
      </div>
    </section>
  `,
  styles: [`
    @keyframes entree {
      from { opacity: 0; transform: translateY(22px); filter: blur(6px); }
      to { opacity: 1; transform: none; filter: none; }
    }
    @keyframes descente {
      0% { transform: scaleY(0); transform-origin: top; }
      45% { transform: scaleY(1); transform-origin: top; }
      55% { transform: scaleY(1); transform-origin: bottom; }
      100% { transform: scaleY(0); transform-origin: bottom; }
    }
    @keyframes zoomLent { from { transform: scale(1.08); } to { transform: scale(1); } }
    .entree { animation: entree 1s var(--ease) both; animation-delay: var(--d, 0ms); }

    /* ───── Héros ───── */
    .hero {
      position: relative;
      overflow: hidden;
      isolation: isolate;
      background: #082823;
      color: #fff;
      min-height: max(640px, 100svh);
      padding: calc(var(--header-h) + 40px) 0 120px;
      display: flex;
      align-items: center;
    }
    .hero-media {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      z-index: -3;
      animation: zoomLent 14s var(--ease) both;
    }
    .hero-overlay {
      position: absolute;
      inset: 0;
      z-index: -2;
      /* Voile plus léger : on laisse respirer la photo. */
      background:
        radial-gradient(60% 45% at 50% 50%, rgba(5, 28, 24, .3) 0%, transparent 100%),
        radial-gradient(110% 75% at 50% 48%, rgba(5, 28, 24, .3) 0%, rgba(5, 28, 24, .66) 100%),
        linear-gradient(180deg, rgba(5, 26, 22, .55) 0%, rgba(5, 26, 22, .05) 28%, rgba(5, 26, 22, .2) 62%, #051c18 100%);
    }
    .hero-grain {
      position: absolute;
      inset: 0;
      z-index: -1;
      opacity: .07;
      pointer-events: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    }
    .hero-inner { width: 100%; }
    .hero-content {
      max-width: 980px;
      margin: 0 auto;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    /* Sur-titre entre deux filets dorés. */
    .hero-pill {
      display: inline-flex;
      align-items: center;
      gap: 18px;
      color: #ecdcae;
      font-size: 11.5px;
      font-weight: 500;
      letter-spacing: .34em;
      text-transform: uppercase;
      margin-bottom: 34px;
      text-shadow: 0 1px 12px rgba(0, 0, 0, .4);
    }
    .hero-pill::before, .hero-pill::after { content: ""; width: 44px; height: 1px; background: linear-gradient(90deg, transparent, #c5a75f); }
    .hero-pill::after { transform: scaleX(-1); }
    .hero h1 {
      font-family: var(--font-titre);
      /* Plafonné pour que « pour vos événements » tienne sur une ligne, même sur téléphone. */
      font-size: min(clamp(1.9rem, 4.3vw, 3.6rem), calc((100vw - 56px) / 15.5));
      font-weight: 500;
      line-height: 1.16;
      letter-spacing: 0.05em;
      margin: 0;
      color: #fff;
      text-wrap: balance;
      background: linear-gradient(180deg, #ffffff 40%, #efe4c6 100%);
      -webkit-background-clip: text;
      background-clip: text;
      -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 4px 24px rgba(0, 0, 0, .3));
    }
    .hero-filet { display: block; width: 64px; height: 1px; margin: 30px 0 0; background: linear-gradient(90deg, transparent, #c5a75f, transparent); }
    /* « pour vos événements » reste sur une seule ligne. */
    .hero h1 .insecable { white-space: nowrap; }
    .hero-lead {
      font-size: clamp(15px, 1.5vw, 18px);
      font-weight: 400;
      letter-spacing: .015em;
      color: rgba(240, 244, 242, .88);
      line-height: 1.8;
      margin: 26px 0 46px;
      max-width: 660px;
      text-shadow: 0 1px 16px rgba(0, 0, 0, .5);
      text-wrap: balance;
    }

    /* Barre de réservation rapide en verre */
    .quick-bar {
      width: 100%;
      max-width: 780px;
      display: grid;
      grid-template-columns: 1fr 1.3fr auto;
      gap: 0;
      align-items: stretch;
      padding: 6px;
      border-radius: var(--r-sm);
      background: rgba(5, 26, 22, .5);
      border: 1px solid rgba(197, 167, 95, .4);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      box-shadow: 0 30px 70px -30px rgba(0, 0, 0, .7);
      text-align: left;
    }
    .quick-field {
      padding: 10px 20px 8px;
      border-radius: 3px;
      transition: background .25s var(--ease);
    }
    .quick-field + .quick-field { border-left: 1px solid rgba(197, 167, 95, .25); }
    .quick-field:focus-within { background: rgba(255, 255, 255, .05); }
    .quick-field label {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #d8c48f;
      font-size: 10px;
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: .24em;
      margin: 0;
    }
    .quick-field label svg { width: 13px; height: 13px; }
    .quick-field input, .quick-field select {
      min-height: 0;
      height: 32px;
      padding: 2px 0;
      background-color: transparent;
      color: #fff;
      border: none;
      border-radius: 0;
      font-size: 15px;
      font-weight: 400;
      letter-spacing: .02em;
      color-scheme: dark;
      box-shadow: none !important;
    }
    .quick-field select { background-position: right 0 center; padding-right: 24px; }
    .quick-field select option { background: #082823; color: #fff; }
    .quick-btn { height: auto; min-height: 58px; padding: 0 28px; border-radius: 3px; font-size: 12px; letter-spacing: .18em; white-space: nowrap; }
    .quick-btn svg { width: 17px; height: 17px; transition: transform .25s var(--ease); }
    .quick-btn:hover svg { transform: translateX(3px); }

    .scroll-cue {
      position: absolute;
      left: 50%;
      bottom: 64px;
      transform: translateX(-50%);
      opacity: .8;
      transition: opacity .2s;
    }
    .scroll-cue:hover { opacity: 1; }
    /* Indice de défilement : un fil doré qui descend. */
    .trait { display: block; width: 1px; height: 56px; background: rgba(255, 255, 255, .18); position: relative; overflow: hidden; }
    .trait::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, transparent, #c5a75f); animation: descente 2.6s infinite var(--ease); }

    @media (max-width: 780px) {
      .hero { padding-bottom: 110px; }
      .quick-bar { grid-template-columns: 1fr; padding: 8px; }
      .quick-field + .quick-field { border-left: none; border-top: 1px solid rgba(197, 167, 95, .25); }
      .hero-pill { gap: 10px; font-size: 9.5px; letter-spacing: .24em; white-space: nowrap; }
      .hero-pill::before, .hero-pill::after { width: 20px; }
      .quick-btn { width: 100%; }
      .scroll-cue { display: none; }
    }

    /* ───── Chiffres clés ───── */
    .stats-wrap { position: relative; z-index: 3; margin-top: -64px; }
    .stats-panel {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      background: #fff;
      border: 1px solid var(--hdp-filet);
      border-radius: var(--r-sm);
      box-shadow: var(--sh-3);
      padding: 10px;
    }
    .stat-item { display: flex; align-items: center; gap: 16px; padding: 20px 22px; position: relative; }
    .stat-item + .stat-item::before { content: ""; position: absolute; left: 0; top: 26%; bottom: 26%; width: 1px; background: var(--hdp-filet); }
    .stat-item strong {
      font-family: var(--font-titre);
      font-size: 2.2rem;
      font-weight: 500;
      letter-spacing: 0.03em;
      line-height: 1;
      background: var(--hdp-gold-grad);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
      white-space: nowrap;
    }
    .stat-item strong em { font-style: normal; font-size: .6em; margin-left: 1px; }
    .stat-item strong.mm { display: flex; }
    .mm i { width: 20px; height: 20px; border-radius: 50%; border: 2px solid #fff; margin-left: -6px; }
    .mm i:first-child { margin-left: 0; }
    .stat-item span { font-size: 12.5px; color: var(--hdp-muted); line-height: 1.5; }
    .stat-item b { display: block; margin-bottom: 2px; font-size: 11px; letter-spacing: .2em; text-transform: uppercase; color: var(--hdp-emerald); font-weight: 600; }
    @media (max-width: 900px) {
      .stats-panel { grid-template-columns: repeat(2, 1fr); }
      .stat-item:nth-child(3)::before { display: none; }
    }
    @media (max-width: 480px) {
      .stats-wrap { margin-top: -56px; }
      .stat-item { flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px; }
      .stat-item strong { font-size: 1.9rem; }
    }

    /* ───── Sections ───── */
    .section { position: relative; padding: clamp(84px, 11vw, 140px) 0; }
    .section-header { text-align: center; max-width: 700px; margin: 0 auto clamp(44px, 6vw, 72px); }
    .section-tag {
      display: inline-flex;
      align-items: center;
      gap: 14px;
      font-size: 11px;
      letter-spacing: .32em;
      text-transform: uppercase;
      font-weight: 500;
      color: var(--hdp-gold-dark);
      margin-bottom: 20px;
    }
    .section-tag::before, .section-tag::after { content: ""; width: 32px; height: 1px; background: currentColor; opacity: .55; }
    .section-header h2 { font-family: var(--font-titre); font-weight: 500; margin: 0 0 18px; font-size: clamp(1.6rem, 3.4vw, 2.4rem); line-height: 1.2; letter-spacing: 0.04em; text-wrap: balance; }
    .section-header p { margin: 0 auto; color: var(--hdp-muted); font-size: 15.5px; line-height: 1.8; max-width: 560px; }
    /* En-têtes de section agrandis (expérience, galerie). */
    .section-header.grand { max-width: 860px; }
    .section-header.grand h2 { font-size: clamp(1.8rem, 4vw, 2.9rem); line-height: 1.18; }
    @media (max-width: 600px) {
      .section-tag { gap: 10px; font-size: 10px; letter-spacing: .22em; }
      .section-tag::before, .section-tag::after { width: 18px; }
      .cta-card .section-tag::before, .cta-card .section-tag::after { display: none; }
    }

    /* ───── Cartes espaces ───── */
    .spaces-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; }
    @media (max-width: 980px) { .spaces-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 660px) { .spaces-grid { grid-template-columns: 1fr; } }
    .space-card {
      display: flex;
      flex-direction: column;
      background: #fff;
      border-radius: var(--r-sm);
      overflow: hidden;
      border: 1px solid var(--hdp-border);
      transition: transform .6s var(--ease), box-shadow .6s var(--ease), border-color .6s var(--ease);
    }
    .space-card:hover { transform: translateY(-4px); box-shadow: var(--sh-3); border-color: var(--hdp-filet); }
    .space-card.featured { border-color: var(--hdp-filet); }
    .space-photo {
      position: relative;
      aspect-ratio: 4 / 3;
      margin: 0;
      border-radius: 0;
      overflow: hidden;
      display: grid;
      place-items: center;
    }
    .space-photo::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,.2) 0%, transparent 30%, transparent 62%, rgba(0,0,0,.4) 100%); }
    .space-photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform 1.4s var(--ease); }
    .space-card:hover .space-photo img { transform: scale(1.04); }
    .ph-salle { background: radial-gradient(circle at 30% 20%, #245540, #082823 70%); }
    .ph-jardin { background: radial-gradient(circle at 30% 20%, #2f6b4c, #0b3b2c 70%); }
    .ph-shooting { background: radial-gradient(circle at 30% 20%, #7d6530, #1d322c 70%); }
    .ph-text { position: relative; z-index: 1; font-family: var(--font-display); font-size: 1.3rem; font-weight: 600; color: #ece1c1; letter-spacing: -.01em; }
    .photo-badge {
      position: absolute;
      top: 16px;
      left: 16px;
      z-index: 2;
      padding: 6px 12px;
      border-radius: 2px;
      font-size: 10px;
      font-weight: 500;
      letter-spacing: .22em;
      text-transform: uppercase;
      color: #fff;
      background: rgba(5, 26, 22, .35);
      border: 1px solid rgba(255, 255, 255, .35);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }
    .photo-badge.gold { color: #f1e4bf; border-color: rgba(197, 167, 95, .85); }
    .price-pill {
      position: absolute;
      right: 16px;
      bottom: 16px;
      z-index: 2;
      padding: 0;
      color: #fff;
      font-family: var(--font-display);
      font-size: 16px;
      font-weight: 500;
      letter-spacing: .03em;
      text-shadow: 0 1px 10px rgba(0, 0, 0, .5);
    }
    .price-pill small { font-size: 10px; font-weight: 500; letter-spacing: .2em; text-transform: uppercase; opacity: .85; }
    .space-body { padding: 28px 28px 26px; display: flex; flex-direction: column; flex: 1; }
    .space-body h3 { margin: 0 0 10px; font-family: var(--font-titre); font-size: 1.35rem; font-weight: 500; letter-spacing: .04em; }
    .space-body p { font-size: 14px; line-height: 1.75; color: var(--hdp-muted); margin: 0 0 20px; }
    .features { list-style: none; margin: 0 0 26px; padding: 18px 0 0; border-top: 1px solid var(--hdp-border); display: grid; gap: 10px; font-size: 13.5px; flex: 1; }
    .features li { position: relative; padding-left: 24px; }
    .features li strong { font-weight: 600; }
    /* Petit losange doré en guise de puce. */
    .features li::before {
      content: "";
      position: absolute;
      left: 2px;
      top: .62em;
      width: 6px;
      height: 6px;
      transform: rotate(45deg);
      border: 1px solid var(--hdp-gold);
    }
    .space-cta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 16px 0 0;
      border-top: 1px solid var(--hdp-border);
      color: var(--hdp-emerald);
      font-weight: 600;
      font-size: 11.5px;
      letter-spacing: .2em;
      text-transform: uppercase;
      text-decoration: none;
      transition: color .35s var(--ease);
    }
    .fleche {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      border: 1px solid var(--hdp-filet);
      color: var(--hdp-gold-dark);
      transition: transform .35s var(--ease), background .35s var(--ease), color .35s var(--ease), border-color .35s var(--ease);
    }
    .fleche svg { width: 15px; height: 15px; }
    .space-cta:hover { color: var(--hdp-gold-dark); }
    .space-cta:hover .fleche { transform: translateX(3px); background: var(--hdp-emerald); border-color: var(--hdp-emerald); color: var(--hdp-gold-light); }

    /* ───── Section sombre (expérience) ───── */
    .section-dark {
      overflow: hidden;
      background: linear-gradient(180deg, #082823 0%, #051c18 100%);
      color: #fff;
    }

    .section-dark .section-header h2 { color: #fff; }
    .section-dark .section-header p { color: rgba(214, 226, 222, .72); }
    .section-dark .section-tag { color: var(--hdp-gold); }
    .orbe { position: absolute; border-radius: 50%; filter: blur(80px); pointer-events: none; }
    .orbe-1 { width: 480px; height: 480px; left: -160px; top: -120px; background: rgba(197, 167, 95, .08); }
    .orbe-2 { width: 520px; height: 520px; right: -200px; bottom: -220px; background: rgba(38, 98, 74, .2); }
    /* Trois colonnes séparées par des filets, sans boîtes. */
    .services-grid { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; border-top: 1px solid rgba(197, 167, 95, .22); }
    @media (max-width: 900px) { .services-grid { grid-template-columns: 1fr; } }
    .service-box {
      position: relative;
      padding: 44px 36px 8px;
      transition: background .6s var(--ease);
    }
    .service-box + .service-box { border-left: 1px solid rgba(197, 167, 95, .22); }
    .service-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; }
    .service-icon {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      color: var(--hdp-gold);
      border: 1px solid rgba(197, 167, 95, .5);
      transition: background .45s var(--ease), color .45s var(--ease);
    }
    .service-box:hover .service-icon { background: var(--hdp-gold); color: #082823; }
    .service-icon svg { width: 22px; height: 22px; stroke-width: 1.4; }
    .service-num { font-family: var(--font-titre); font-size: 1.1rem; font-weight: 500; letter-spacing: .2em; line-height: 1; color: rgba(197, 167, 95, .7); }
    .service-box h3 { margin: 0 0 12px; color: #fff; font-size: 1.15rem; font-weight: 500; letter-spacing: .02em; }
    .service-box p { margin: 0; font-size: 14.5px; color: rgba(214, 226, 222, .68); line-height: 1.8; }
    @media (max-width: 900px) {
      .service-box { padding: 32px 4px; }
      .service-box + .service-box { border-left: none; border-top: 1px solid rgba(197, 167, 95, .22); }
    }

    /* ───── Galerie ───── */
    .gallery-grid { display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: 230px; gap: 10px; }
    .gallery-slot {
      position: relative;
      overflow: hidden;
      border-radius: 3px;
      background: radial-gradient(circle at 30% 20%, #1a4534, #082823 75%);
      display: grid;
      place-items: center;
      color: rgba(241, 226, 184, .8);
      font-size: 13.5px;
      font-weight: 500;
      text-align: center;
      padding: 16px;
    }
    .gallery-slot:not(.has-photo)::before { content: ""; position: absolute; inset: 10px; border: 1px solid rgba(197, 167, 95, .25); border-radius: 2px; }
    .gallery-slot.has-photo { padding: 0; cursor: zoom-in; }
    .gallery-slot.has-photo:focus-visible { outline: 3px solid var(--hdp-gold); outline-offset: 3px; }
    .loupe { position: absolute; z-index: 2; top: 12px; right: 12px; width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: rgba(5, 28, 24,.45); border: 1px solid rgba(255,255,255,.2); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); opacity: 0; transform: scale(.85); transition: opacity .3s var(--ease), transform .3s var(--ease); }
    .loupe svg { width: 16px; height: 16px; }
    .gallery-slot:hover .loupe, .gallery-slot:focus-visible .loupe { opacity: 1; transform: none; }
    @media (hover: none) { .loupe { opacity: 1; transform: none; } }
    .gallery-slot img, .gallery-slot video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform 1.4s var(--ease), filter .6s var(--ease); }
    .gallery-slot.has-photo:hover img { transform: scale(1.035); filter: brightness(1.05); }
    .gallery-caption {
      position: absolute;
      left: 12px;
      right: 12px;
      bottom: 12px;
      padding: 9px 14px;
      border-radius: 2px;
      color: #fff;
      font-size: 13px;
      font-weight: 500;
      text-align: left;
      background: rgba(5, 28, 24, .5);
      border: 1px solid rgba(255, 255, 255, .14);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
    .slot-large { grid-column: span 2; grid-row: span 2; }
    @media (max-width: 800px) {
      .gallery-grid { grid-template-columns: repeat(2, 1fr); grid-auto-rows: 180px; }
    }
    @media (max-width: 480px) {
      .gallery-grid { grid-template-columns: 1fr; grid-auto-rows: 220px; }
      .slot-large { grid-column: span 1; grid-row: span 1; }
    }

    /* ───── Appel à l'action ───── */
    .cta-wrap { padding-bottom: clamp(72px, 10vw, 110px); }
    .cta-card {
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 28px;
      flex-wrap: wrap;
      padding: clamp(40px, 6vw, 72px);
      border-radius: var(--r-sm);
      background: linear-gradient(135deg, #10392d 0%, #082823 60%);
      color: #fff;
      box-shadow: var(--sh-3);
    }
    /* Cadre doré intérieur, façon carton d'invitation. */
    .cta-card::before { content: ""; position: absolute; inset: 12px; border: 1px solid rgba(197, 167, 95, .3); border-radius: 2px; pointer-events: none; }
    .cta-lueur { position: absolute; width: 520px; height: 520px; right: -140px; top: -260px; border-radius: 50%; background: radial-gradient(circle, rgba(197, 167, 95, .16), transparent 65%); pointer-events: none; }
    .cta-texte { position: relative; max-width: 560px; }
    .cta-card .section-tag { color: var(--hdp-gold); margin-bottom: 10px; }
    .cta-card h2 { font-family: var(--font-titre); font-weight: 500; margin: 0 0 14px; color: #fff; font-size: clamp(1.45rem, 3vw, 2.1rem); line-height: 1.2; letter-spacing: .04em; }
    .cta-card p { margin: 0; color: rgba(214, 226, 222, .75); font-size: 15px; line-height: 1.8; }
    .cta-card p a { color: var(--hdp-gold-light); font-weight: 500; text-decoration: none; white-space: nowrap; border-bottom: 1px solid rgba(220, 199, 146, .4); }
    .cta-card .btn { position: relative; }
    .cta-card .btn svg { width: 17px; height: 17px; }
    @media (max-width: 720px) {
      .cta-card { text-align: center; justify-content: center; }
      .cta-card .btn { width: 100%; }
    }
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
  /** Photo de la galerie ouverte en grand (null = fermée). */
  photoOuverte: number | null = null;

  /** Découpe le titre pour que « pour vos événements » ne soit jamais coupé en fin de ligne. */
  get titreHero(): { texte: string; insecable: boolean }[] {
    const titre = this.content.heroTitle ?? '';
    const groupe = /pour vos événements/i.exec(titre);
    if (!groupe) return [{ texte: titre, insecable: false }];
    return [
      { texte: titre.slice(0, groupe.index), insecable: false },
      { texte: groupe[0], insecable: true },
      { texte: titre.slice(groupe.index + groupe[0].length), insecable: false },
    ].filter((m) => m.texte);
  }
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
