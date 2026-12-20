import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { Media } from '../core/models';

/**
 * Visionneuse plein écran (« lightbox ») : photo en grand, légende, compteur,
 * flèches, vignettes, clavier (← → Échap) et balayage au doigt sur téléphone.
 */
@Component({
  selector: 'app-visionneuse',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="vision" *ngIf="index !== null && courant as m" role="dialog" aria-modal="true" [attr.aria-label]="m.legende || 'Galerie photo'" (click)="fermer()">
      <div class="barre" (click)="$event.stopPropagation()">
        <span class="compteur">{{ index + 1 }} <i>/</i> {{ medias.length }}</span>
        <button type="button" class="rond" (click)="fermer()" aria-label="Fermer">
          <svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <div class="scene" (touchstart)="debutToucher($event)" (touchend)="finToucher($event)">
        <button type="button" class="rond fleche gauche" *ngIf="medias.length > 1" (click)="precedente(); $event.stopPropagation()" aria-label="Photo précédente">
          <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
        </button>

        <ng-container *ngFor="let cle of [index]">
          <figure [class.vers-gauche]="sens < 0" (click)="$event.stopPropagation()">
            <img *ngIf="m.type === 'IMAGE'" [src]="m.url" [attr.srcset]="m.srcset" sizes="100vw" [alt]="m.texteAlt || m.legende || 'Hawa Djeman Prestige'" (load)="charge = true" [class.pret]="charge" />
            <video *ngIf="m.type === 'VIDEO'" [src]="m.url" controls autoplay playsinline></video>
            <span class="attente" *ngIf="m.type === 'IMAGE' && !charge" aria-hidden="true"></span>
          </figure>
        </ng-container>

        <button type="button" class="rond fleche droite" *ngIf="medias.length > 1" (click)="suivante(); $event.stopPropagation()" aria-label="Photo suivante">
          <svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6" /></svg>
        </button>
      </div>

      <div class="bas" (click)="$event.stopPropagation()">
        <p class="legende" *ngIf="m.legende">{{ m.legende }}</p>
        <div class="vignettes" *ngIf="medias.length > 1">
          <button type="button" *ngFor="let v of medias; let i = index" [class.on]="i === index" (click)="aller(i)" [attr.aria-label]="'Photo ' + (i + 1)">
            <img *ngIf="v.type === 'IMAGE'" [src]="v.miniature" alt="" loading="lazy" />
            <span *ngIf="v.type === 'VIDEO'" class="video">▶</span>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .vision {
      position: fixed;
      inset: 0;
      z-index: 100;
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      background: rgba(2, 14, 11, .94);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      color: #fff;
      animation: apparition .35s var(--ease) both;
      user-select: none;
    }
    @keyframes apparition { from { opacity: 0; } to { opacity: 1; } }
    .barre { display: flex; justify-content: space-between; align-items: center; padding: 16px clamp(14px, 3vw, 28px); }
    .compteur { font-family: var(--font-display); font-size: 15px; letter-spacing: .08em; color: rgba(255,255,255,.85); }
    .compteur i { font-style: normal; color: var(--hdp-gold); margin: 0 4px; }
    .rond {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      border: 1px solid rgba(255,255,255,.18);
      background: rgba(255,255,255,.08);
      color: #fff;
      cursor: pointer;
      transition: background .2s, border-color .2s, transform .2s var(--ease);
    }
    .rond:hover { background: rgba(255,255,255,.16); border-color: rgba(197, 167, 95,.6); }
    .rond svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

    .scene { position: relative; display: flex; align-items: center; justify-content: center; min-height: 0; padding: 0 clamp(8px, 7vw, 96px); }
    figure { margin: 0; position: relative; display: grid; place-items: center; max-width: 100%; max-height: 100%; height: 100%; animation: glisse .45s var(--ease) both; }
    figure.vers-gauche { animation-name: glisseGauche; }
    @keyframes glisse { from { opacity: 0; transform: translateX(40px) scale(.98); } to { opacity: 1; transform: none; } }
    @keyframes glisseGauche { from { opacity: 0; transform: translateX(-40px) scale(.98); } to { opacity: 1; transform: none; } }
    figure img, figure video {
      max-width: 100%;
      max-height: calc(100vh - 230px);
      max-height: calc(100dvh - 230px);
      object-fit: contain;
      border-radius: 14px;
      box-shadow: 0 30px 80px -20px rgba(0,0,0,.8);
    }
    figure img { opacity: 0; transition: opacity .3s; }
    figure img.pret { opacity: 1; }
    .attente { position: absolute; width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(255,255,255,.15); border-top-color: var(--hdp-gold); animation: tourne .8s linear infinite; }
    @keyframes tourne { to { transform: rotate(360deg); } }
    .fleche { position: absolute; top: 50%; margin-top: -23px; z-index: 2; }
    .fleche:hover { transform: scale(1.06); }
    .gauche { left: clamp(8px, 2vw, 28px); }
    .droite { right: clamp(8px, 2vw, 28px); }

    .bas { padding: 14px 16px 20px; display: grid; gap: 14px; justify-items: center; }
    .legende { margin: 0; font-family: var(--font-display); font-size: 17px; font-weight: 500; text-align: center; }
    .vignettes { display: flex; gap: 8px; max-width: 100%; overflow-x: auto; padding: 4px; scrollbar-width: none; }
    .vignettes::-webkit-scrollbar { display: none; }
    .vignettes button { flex-shrink: 0; width: 72px; height: 50px; padding: 0; border-radius: 10px; overflow: hidden; border: 2px solid transparent; background: #09332c; cursor: pointer; opacity: .5; transition: opacity .2s, border-color .2s, transform .2s var(--ease); }
    .vignettes button:hover { opacity: .85; }
    .vignettes button.on { opacity: 1; border-color: var(--hdp-gold); transform: translateY(-2px); }
    .vignettes img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .video { display: grid; place-items: center; height: 100%; color: var(--hdp-gold); }

    @media (max-width: 640px) {
      .scene { padding: 0; }
      figure img, figure video { border-radius: 0; max-height: calc(100dvh - 190px); }
      .fleche { display: none; }
      .vignettes button { width: 56px; height: 40px; }
    }
  `],
})
export class VisionneuseComponent implements OnChanges, OnDestroy {
  @Input() medias: Media[] = [];
  /** Photo affichée ; null = visionneuse fermée. */
  @Input() index: number | null = null;
  @Output() indexChange = new EventEmitter<number | null>();

  charge = false;
  sens = 1;
  private xDepart = 0;

  get courant(): Media | null {
    return this.index === null ? null : this.medias[this.index] ?? null;
  }

  ngOnChanges(): void {
    document.body.style.overflow = this.index === null ? '' : 'hidden';
    this.charge = false;
    this.centrerVignette();
  }

  /** Garde la vignette active visible dans la bande (utile sur téléphone). */
  private centrerVignette(): void {
    setTimeout(() =>
      document.querySelector('.vision .vignettes button.on')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }),
    );
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }

  aller(i: number, sens = i >= (this.index ?? 0) ? 1 : -1): void {
    if (i === this.index) return;
    this.sens = sens;
    this.charge = false;
    this.index = i;
    this.indexChange.emit(i);
    this.centrerVignette();
  }

  suivante(): void {
    if (this.index !== null) this.aller((this.index + 1) % this.medias.length, 1);
  }

  precedente(): void {
    if (this.index !== null) this.aller((this.index - 1 + this.medias.length) % this.medias.length, -1);
  }

  fermer(): void {
    this.index = null;
    document.body.style.overflow = '';
    this.indexChange.emit(null);
  }

  @HostListener('document:keydown', ['$event'])
  clavier(e: KeyboardEvent): void {
    if (this.index === null) return;
    if (e.key === 'Escape') this.fermer();
    else if (e.key === 'ArrowRight') this.suivante();
    else if (e.key === 'ArrowLeft') this.precedente();
  }

  debutToucher(e: TouchEvent): void {
    this.xDepart = e.changedTouches[0].clientX;
  }

  finToucher(e: TouchEvent): void {
    const dx = e.changedTouches[0].clientX - this.xDepart;
    if (Math.abs(dx) > 50) (dx < 0 ? this.suivante() : this.precedente());
  }
}
