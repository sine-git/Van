import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime, Subject, Subscription, switchMap, of, catchError, tap } from 'rxjs';
import { ApiService, messageErreur } from '../../core/api.service';
import { PIPES } from '../../core/format';
import { Catalogue, Devis, DisponibiliteZone, Media } from '../../core/models';
import { DemandeForm } from '../../shared/demande-form';
import { DemandeFormComponent } from '../../shared/demande-form.component';
import { DevisPanelComponent } from '../../shared/devis-panel.component';

@Component({
  selector: 'app-reservation-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DemandeFormComponent, DevisPanelComponent, ...PIPES],
  template: `
    <!-- Bandeau d'en-tête : photo de la bannière d'accueil, sinon la 1re photo de la galerie, sinon l'aperçu de la vidéo -->
    <header class="bandeau">
      <img *ngIf="photoBandeau as p; else apercuVideo" class="bandeau-photo" [src]="p.url" [attr.srcset]="p.srcset" sizes="100vw" alt="" />
      <ng-template #apercuVideo><img class="bandeau-photo" src="assets/media/hero-poster.jpg" alt="" /></ng-template>
      <div class="bandeau-voile" aria-hidden="true"></div>
      <div class="container bandeau-contenu">
        <span class="bandeau-sur">Réservation en ligne</span>
        <h1>Réserver votre événement</h1>
        <span class="bandeau-filet" aria-hidden="true"></span>
        <p>Prix et disponibilité en temps réel. Paiement intégral par Orange Money, Moov Money, Wave ou virement.</p>
      </div>
    </header>

    <div class="container page espace-luxe">

      <div class="alert alert-error" *ngIf="erreurChargement">{{ erreurChargement }}</div>

      <div class="layout" *ngIf="f">
        <div class="stack">
          <app-demande-form [f]="f" [disponibilites]="disponibilites" (change)="recalculer()" (dateChange)="chargerDispos($event)"></app-demande-form>

          <section class="card">
            <h2 class="etape"><span class="n">{{ f.type?.zoneObligatoire ? 5 : 4 }}</span>Vos coordonnées</h2>
            <div class="grid-3">
              <div><label>Prénom *</label><input [(ngModel)]="client.prenom" maxlength="80" autocomplete="given-name" /></div>
              <div><label>Nom *</label><input [(ngModel)]="client.nom" maxlength="80" autocomplete="family-name" /></div>
              <div><label>Téléphone *</label><input [(ngModel)]="client.telephone" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="76 12 34 56" /></div>
            </div>
            <div style="margin-top: 12px"><label>E-mail (facultatif)</label><input type="email" [(ngModel)]="client.email" maxlength="120" autocomplete="email" /></div>
            <div style="margin-top: 12px"><label>Précisions (facultatif)</label><textarea rows="2" [(ngModel)]="notes" maxlength="1000"></textarea></div>
          </section>

          <section class="card">
            <h2 class="etape"><span class="n">{{ f.type?.zoneObligatoire ? 6 : 5 }}</span>Paiement et conditions</h2>
            <div class="chips">
              <button type="button" class="chip" [class.on]="mode === 'MOBILE_MONEY'" (click)="mode = 'MOBILE_MONEY'">Mobile Money (immédiat)</button>
              <button type="button" class="chip" [class.on]="mode === 'VIREMENT'" (click)="mode = 'VIREMENT'">Virement bancaire</button>
            </div>
            <p class="field-hint" *ngIf="mode === 'MOBILE_MONEY'">
              Le créneau vous est réservé {{ cat?.regles?.blocageEnLigneMinutes }} minutes, le temps de valider le paiement sur votre téléphone.
            </p>
            <p class="field-hint" *ngIf="mode === 'VIREMENT'">
              Le créneau vous est réservé {{ cat?.regles?.blocageVirementHeures }} heures. Il est confirmé à réception du virement.
            </p>
            <div class="stack" style="margin-top: 12px">
              <label class="check"><input type="checkbox" [(ngModel)]="cguAcceptees" />
                <span>J'accepte les <button type="button" class="btn-link" (click)="cguOuvertes = !cguOuvertes">conditions générales</button> (version {{ cat?.cgu?.version }}) *</span>
              </label>
              <div class="cgu" *ngIf="cguOuvertes">{{ cat?.cgu?.texte }}</div>
              <label class="check"><input type="checkbox" [(ngModel)]="droitImage" />
                <span>{{ cat?.cgu?.texteDroitImage || 'J’autorise HAWA DJEMAN à filmer et photographier l’événement.' }}</span>
              </label>
            </div>
          </section>
        </div>

        <aside>
          <app-devis-panel [devis]="devis" [erreur]="erreurDevis" [manque]="f.manque()" [chargement]="calcul">
            <div class="alert alert-error" *ngIf="erreur" style="margin-top: 12px">{{ erreur }}</div>
            <button class="btn btn-gold full" [disabled]="!peutValider() || envoi" (click)="valider()">
              {{ envoi ? 'Envoi…' : mode === 'VIREMENT' ? 'Réserver et payer par virement' : 'Réserver et payer ' + (devis ? (devis.total | fcfa) : '') }}
            </button>
            <p class="muted small" style="margin: 8px 0 0">Déjà client ? <a routerLink="/mes-reservations">Retrouver mes réservations</a></p>
          </app-devis-panel>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .bandeau {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      background: #082823;
      color: #fff;
      text-align: center;
      padding: clamp(56px, 8vw, 96px) 0 clamp(52px, 7vw, 84px);
    }
    .bandeau-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 40%; z-index: -2; }
    .bandeau-voile { position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgba(5, 26, 22, .78) 0%, rgba(5, 26, 22, .62) 50%, rgba(5, 26, 22, .88) 100%); }
    .bandeau-contenu { display: flex; flex-direction: column; align-items: center; }
    .bandeau-sur { display: inline-flex; align-items: center; gap: 16px; font-size: 11px; font-weight: 500; letter-spacing: .34em; text-transform: uppercase; color: #e4d3a4; }
    .bandeau-sur::before, .bandeau-sur::after { content: ""; width: 36px; height: 1px; background: linear-gradient(90deg, transparent, #c5a75f); }
    .bandeau-sur::after { transform: scaleX(-1); }
    .bandeau h1 { margin: 22px 0 0; font-family: var(--font-titre); font-weight: 500; font-size: clamp(1.7rem, 3.6vw, 2.7rem); letter-spacing: .05em; line-height: 1.15; color: #fff; }
    .bandeau-filet { display: block; width: 56px; height: 1px; margin: 24px 0 20px; background: linear-gradient(90deg, transparent, #c5a75f, transparent); }
    .bandeau p { margin: 0; max-width: 560px; font-size: 15px; line-height: 1.8; color: rgba(236, 242, 240, .82); }
    @media (max-width: 600px) {
      .bandeau-sur { gap: 10px; font-size: 10px; letter-spacing: .24em; }
      .bandeau-sur::before, .bandeau-sur::after { width: 20px; }
    }
    .page.espace-luxe { padding-top: clamp(36px, 5vw, 56px); }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 390px; gap: 32px; align-items: start; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
    /* Le résumé reste visible pendant le défilement (colonne de droite). */
    .layout > aside { position: sticky; top: calc(var(--header-h) + 20px); max-height: calc(100vh - var(--header-h) - 40px); overflow-y: auto; border-radius: var(--r-lg); scrollbar-width: none; }
    .layout > aside::-webkit-scrollbar { display: none; }
    @media (max-width: 960px) { .layout > aside { position: static; max-height: none; overflow: visible; } }
    .full { width: 100%; margin-top: 14px; padding: 13px 10px; font-size: 12px; letter-spacing: .1em; }
    .cgu { white-space: pre-wrap; font-size: 12.5px; line-height: 1.7; max-height: 220px; overflow: auto; background: var(--hdp-surface-2); border: 1px solid var(--hdp-filet); padding: 16px 18px; border-radius: var(--r-sm); }
    .full { min-height: 54px; border-radius: var(--r-sm); }
  `],
})
export class ReservationPageComponent implements OnInit, OnDestroy {
  cat: Catalogue | null = null;
  f: DemandeForm | null = null;
  disponibilites: DisponibiliteZone[] = [];
  devis: Devis | null = null;
  erreurDevis = '';
  erreur = '';
  erreurChargement = '';
  calcul = false;
  envoi = false;
  client = { prenom: '', nom: '', telephone: '', email: '' };
  notes = '';
  mode: 'MOBILE_MONEY' | 'VIREMENT' = 'MOBILE_MONEY';
  cguAcceptees = false;
  cguOuvertes = false;
  droitImage = true;
  /** Fond du bandeau : photo de la bannière d'accueil, à défaut la première photo de la galerie. */
  photoBandeau: Media | null = null;
  private derniereCle = '';
  private declencheur = new Subject<void>();
  private abonnement?: Subscription;

  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute, private readonly router: Router) {}

  ngOnInit() {
    this.api.site().subscribe({
      next: (site) => (this.photoBandeau = site.hero.find((m) => m.type === 'IMAGE') ?? site.galerie.find((m) => m.type === 'IMAGE') ?? null),
      error: () => {},
    });
    this.abonnement = this.declencheur
      .pipe(
        debounceTime(350),
        switchMap(() => {
          if (!this.f || this.f.manque()) {
            this.devis = null;
            return of(null);
          }
          const cle = this.f.cle();
          if (cle === this.derniereCle) return of(undefined);
          this.derniereCle = cle;
          this.calcul = true;
          return this.api.devisPublic(this.f.demande()).pipe(
            tap(() => (this.erreurDevis = '')),
            catchError((e) => {
              this.erreurDevis = messageErreur(e);
              return of(null);
            }),
          );
        }),
      )
      .subscribe((d) => {
        this.calcul = false;
        if (d !== undefined) this.devis = d;
      });

    this.api.catalogue().subscribe({
      next: (cat) => {
        this.cat = cat;
        const f = new DemandeForm(cat);
        const q = this.route.snapshot.queryParamMap;
        if (q.get('date')) f.date = q.get('date')!;
        const zone = cat.zones.find((z) => z.code === q.get('space'));
        const type = (q.get('space') === 'SHOOTING' ? cat.types.find((t) => t.code === 'SHOOTING') : undefined) ?? cat.types.find((t) => t.code === q.get('type')) ?? cat.types[0];
        if (type) f.choisirType(type);
        if (zone && f.type?.zoneObligatoire) f.zoneId = zone.id;
        this.f = f;
        this.chargerDispos(f.date);
        this.recalculer();
      },
      error: (e) => (this.erreurChargement = messageErreur(e)),
    });
  }

  ngOnDestroy() {
    this.abonnement?.unsubscribe();
  }

  recalculer() {
    this.declencheur.next();
  }

  chargerDispos(date: string) {
    this.api.disponibilites(date).subscribe({ next: (d) => (this.disponibilites = d), error: () => (this.disponibilites = []) });
  }

  peutValider() {
    return !!this.devis?.disponible && !this.erreurDevis && this.cguAcceptees && !!this.client.prenom.trim() && !!this.client.nom.trim() && this.client.telephone.replace(/\D/g, '').length >= 8;
  }

  valider() {
    if (!this.f) return;
    this.envoi = true;
    this.erreur = '';
    const client = { ...this.client, ...(this.client.email.trim() ? {} : { email: undefined }) };
    this.api
      .reserverEnLigne({ ...this.f.demande(), client, droitImage: this.droitImage, cguAcceptees: this.cguAcceptees, notes: this.notes || undefined, mode: this.mode })
      .subscribe({
        next: (r) => this.router.navigate(['/reservation', r.id]),
        error: (e) => {
          this.envoi = false;
          this.erreur = messageErreur(e);
          this.derniereCle = '';
          this.recalculer();
          this.chargerDispos(this.f!.date);
        },
      });
  }
}
