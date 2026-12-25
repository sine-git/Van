import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime, Subject, Subscription, switchMap, of, catchError, tap } from 'rxjs';
import { ApiService, messageErreur } from '../../core/api.service';
import { PIPES } from '../../core/format';
import { Catalogue, Devis, DisponibiliteZone } from '../../core/models';
import { DemandeForm } from '../../shared/demande-form';
import { DemandeFormComponent } from '../../shared/demande-form.component';
import { DevisPanelComponent } from '../../shared/devis-panel.component';

@Component({
  selector: 'app-reservation-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, DemandeFormComponent, DevisPanelComponent, ...PIPES],
  template: `
    <div class="container page">
      <div class="page-head">
        <div>
          <span class="eyebrow">Réservation en ligne</span>
          <h1>Réserver chez Hawa Djeman Prestige</h1>
          <p>Prix et disponibilité en temps réel. Paiement intégral par Orange Money, Moov Money, Wave, ou virement.</p>
        </div>
      </div>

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
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: 24px; align-items: start; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
    /* Le résumé reste visible pendant le défilement (colonne de droite). */
    .layout > aside { position: sticky; top: calc(var(--header-h) + 20px); max-height: calc(100vh - var(--header-h) - 40px); overflow-y: auto; border-radius: var(--r-lg); scrollbar-width: none; }
    .layout > aside::-webkit-scrollbar { display: none; }
    @media (max-width: 960px) { .layout > aside { position: static; max-height: none; overflow: visible; } }
    .full { width: 100%; margin-top: 14px; padding: 13px 10px; font-size: 12px; letter-spacing: .1em; }
    .cgu { white-space: pre-wrap; font-size: 12.5px; max-height: 220px; overflow: auto; background: var(--hdp-surface-2); border: 1px solid var(--hdp-border); padding: 14px; border-radius: 12px; }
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
  private derniereCle = '';
  private declencheur = new Subject<void>();
  private abonnement?: Subscription;

  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute, private readonly router: Router) {}

  ngOnInit() {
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
