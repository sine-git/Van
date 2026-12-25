import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, of, Subject, Subscription, switchMap, tap } from 'rxjs';
import { ApiService, messageErreur } from '../../core/api.service';
import { MOYENS, numeroPayeurRequis, PIPES } from '../../core/format';
import { Catalogue, Devis, DisponibiliteZone, FicheClient, MoyenPaiement, SessionCaisse } from '../../core/models';
import { ChampNumeroPayeurComponent } from '../../shared/champ-numero-payeur.component';
import { DemandeForm } from '../../shared/demande-form';
import { DemandeFormComponent } from '../../shared/demande-form.component';
import { DevisPanelComponent } from '../../shared/devis-panel.component';

/** Prise de réservation au guichet, sur un seul écran : client → demande → encaissement. */
@Component({
  selector: 'app-guichet-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ChampNumeroPayeurComponent, DemandeFormComponent, DevisPanelComponent, ...PIPES],
  template: `
    <div class="page-head"><div><h1>Nouvelle réservation</h1><p>Au guichet : acompte de {{ cat?.regles?.acomptePourcentage }} % minimum.</p></div></div>

    <div class="alert alert-warn" *ngIf="sessionChargee && !session">
      Votre caisse est fermée : ouvrez-la avant d'encaisser. <a routerLink="/gestion/caisse">Ouvrir ma caisse</a>
    </div>
    <div class="alert alert-error" *ngIf="erreurChargement">{{ erreurChargement }}</div>

    <div class="layout" *ngIf="f">
      <div class="stack">
        <section class="card">
          <h2>Client</h2>
          <div class="grid-3">
            <div>
              <label>Téléphone *</label>
              <input [(ngModel)]="client.telephone" (blur)="chercherClient()" (keyup.enter)="chercherClient()" inputmode="tel" maxlength="30" placeholder="76 12 34 56" />
            </div>
            <div><label>Prénom *</label><input [(ngModel)]="client.prenom" maxlength="80" /></div>
            <div><label>Nom *</label><input [(ngModel)]="client.nom" maxlength="80" /></div>
          </div>
          <div class="alert alert-error" style="margin: 12px 0 0" *ngIf="fiche?.alerte">⚠ {{ fiche?.alerte }}</div>
          <div class="muted small" style="margin-top: 8px" *ngIf="fiche?.client as c">
            Client connu : {{ c.nbReservations }} réservation(s), {{ c.nbAnnulations }} annulation(s).
            <span *ngFor="let r of c.reservations.slice(0, 3)"> · <a [routerLink]="['/gestion/reservations', r.id]">{{ r.reference }}</a> ({{ r.statut | libelle: 'statut' }})</span>
          </div>
          <div class="muted small" style="margin-top: 8px" *ngIf="fiche && !fiche.client">Nouveau client.</div>
        </section>

        <app-demande-form [f]="f" [numeroter]="false" [disponibilites]="disponibilites" (change)="recalculer()" (dateChange)="chargerDispos($event)"></app-demande-form>

        <section class="card">
          <h2>Conditions</h2>
          <div class="stack">
            <label class="check"><input type="checkbox" [(ngModel)]="cguAcceptees" /> Le client a lu et accepté les conditions générales (version {{ cat?.cgu?.version }}) *</label>
            <label class="check"><input type="checkbox" [(ngModel)]="droitImage" /> {{ cat?.cgu?.texteDroitImage || 'Le client autorise HAWA DJEMAN à filmer et photographier.' }}</label>
            <div><label>Notes internes</label><textarea rows="2" [(ngModel)]="notes" maxlength="1000"></textarea></div>
          </div>
        </section>
      </div>

      <aside>
        <app-devis-panel [devis]="devis" [erreur]="erreurDevis" [manque]="f.manque()" [chargement]="calcul" [montrerAcompte]="true">
          <ng-container *ngIf="devis?.disponible">
            <hr />
            <h3>Encaissement</h3>
            <label>Moyen</label>
            <select [(ngModel)]="moyen">
              <option *ngFor="let m of moyens" [value]="m">{{ m | libelle: 'moyen' }}</option>
            </select>
            <div class="grid-2" style="margin-top: 10px">
              <div>
                <label>Montant *</label>
                <input type="number" [(ngModel)]="montant" (ngModelChange)="montantSaisi()" [min]="devis!.acompteMinimum" [max]="devis!.total" />
              </div>
              <div *ngIf="moyen !== 'ESPECES'"><label>Réf. transaction *</label><input [(ngModel)]="reference" maxlength="80" /></div>
            </div>
            <app-champ-numero-payeur *ngIf="numeroRequis" style="display: block; margin-top: 10px" [(valeur)]="telephonePayeur"></app-champ-numero-payeur>
            <div class="versement" role="radiogroup" aria-label="Montant versé">
              <label [class.on]="versement === 'ACOMPTE'" *ngIf="devis!.acompteMinimum < devis!.total">
                <input type="radio" name="versement" value="ACOMPTE" [(ngModel)]="versement" (ngModelChange)="appliquerVersement()" />
                <span>Acompte <small>(minimum)</small></span><strong>{{ devis!.acompteMinimum | fcfa }}</strong>
              </label>
              <label [class.on]="versement === 'TOTAL'">
                <input type="radio" name="versement" value="TOTAL" [(ngModel)]="versement" (ngModelChange)="appliquerVersement()" />
                <span>Totalité</span><strong>{{ devis!.total | fcfa }}</strong>
              </label>
            </div>
            <label class="check" style="margin-top: 12px" *ngIf="devis!.caution">
              <input type="checkbox" [(ngModel)]="encaisserCaution" /> Encaisser aussi la caution ({{ devis!.caution | fcfa }}) en {{ moyen | libelle: 'moyen' }}
            </label>
            <div class="alert alert-error" *ngIf="erreur" style="margin-top: 12px">{{ erreur }}</div>
            <button class="btn btn-gold full" [disabled]="!peutValider() || envoi" (click)="valider()">
              {{ envoi ? 'Enregistrement…' : 'Valider et encaisser ' + (montant | fcfa) }}
            </button>
          </ng-container>
        </app-devis-panel>
      </aside>
    </div>
  `,
  styles: [`
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 18px; align-items: start; }
    @media (max-width: 1100px) { .layout { grid-template-columns: 1fr; } }
    /* Le résumé reste visible pendant le défilement (colonne de droite). */
    .layout > aside { position: sticky; top: calc(var(--header-h) + 20px); max-height: calc(100vh - var(--header-h) - 40px); overflow-y: auto; border-radius: var(--r-lg); scrollbar-width: none; }
    .layout > aside::-webkit-scrollbar { display: none; }
    @media (max-width: 1100px) { .layout > aside { position: static; max-height: none; overflow: visible; } }
    .versement { display: grid; gap: 8px; margin-top: 12px; }
    .versement label { display: flex; gap: 10px; align-items: center; margin: 0; padding: 11px 12px; border: 1px solid var(--hdp-border-strong); border-radius: 12px; font-size: 14px; font-weight: 600; color: var(--hdp-text); cursor: pointer; }
    .versement label.on { border-color: var(--hdp-emerald); background: #f4f7f6; box-shadow: inset 0 0 0 1px var(--hdp-emerald); }
    .versement input { flex-shrink: 0; margin: 0; }
    .versement strong { margin-left: auto; white-space: nowrap; }
    .versement small { font-size: 12px; font-weight: 500; color: var(--hdp-muted); }
    .full { width: 100%; margin-top: 12px; padding: 12px 10px; letter-spacing: .08em; }
    hr { border: none; border-top: 1px solid var(--hdp-border); margin: 16px 0; }
  `],
})
export class GuichetPageComponent implements OnInit, OnDestroy {
  cat: Catalogue | null = null;
  f: DemandeForm | null = null;
  session: SessionCaisse | null = null;
  sessionChargee = false;
  disponibilites: DisponibiliteZone[] = [];
  fiche: FicheClient | null = null;
  devis: Devis | null = null;
  erreurDevis = '';
  erreur = '';
  erreurChargement = '';
  calcul = false;
  envoi = false;
  client = { telephone: '', prenom: '', nom: '' };
  cguAcceptees = false;
  droitImage = true;
  notes = '';
  moyens = MOYENS;
  moyen: MoyenPaiement = 'ESPECES';
  montant = 0;
  versement: 'ACOMPTE' | 'TOTAL' = 'ACOMPTE';
  reference = '';
  telephonePayeur = '';
  encaisserCaution = false;
  private derniereCle = '';
  private declencheur = new Subject<void>();
  private abonnement?: Subscription;

  constructor(private readonly api: ApiService, private readonly router: Router) {}

  ngOnInit() {
    this.api.sessionCaisse().subscribe({ next: (s) => { this.session = s; this.sessionChargee = true; }, error: () => (this.sessionChargee = true) });
    this.abonnement = this.declencheur
      .pipe(
        debounceTime(300),
        switchMap(() => {
          if (!this.f || this.f.manque()) {
            this.devis = null;
            return of(null);
          }
          const cle = this.f.cle();
          if (cle === this.derniereCle) return of(undefined);
          this.derniereCle = cle;
          this.calcul = true;
          return this.api.devisGuichet(this.f.demande()).pipe(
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
        if (d === undefined) return;
        this.devis = d;
        if (d) this.appliquerVersement();
      });

    this.api.cataloguePersonnel().subscribe({
      next: (cat) => {
        this.cat = cat;
        this.f = new DemandeForm(cat);
        if (cat.types[0]) this.f.choisirType(cat.types[0]);
        this.chargerDispos(this.f.date);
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

  chercherClient() {
    const tel = this.client.telephone.trim();
    if (tel.replace(/\D/g, '').length < 8) return;
    this.api.ficheClient(tel).subscribe((fiche) => {
      this.fiche = fiche;
      if (fiche.client) {
        this.client.prenom = fiche.client.prenom;
        this.client.nom = fiche.client.nom;
      }
    });
  }

  /** Reporte le choix acompte / totalité dans le montant, y compris quand le devis change. */
  appliquerVersement() {
    if (!this.devis) return;
    this.montant = this.versement === 'TOTAL' ? this.devis.total : this.devis.acompteMinimum;
    this.montantSaisi();
  }

  /** Montant tapé à la main : le bouton radio suit (en dessous du total, c'est un acompte). */
  montantSaisi() {
    if (this.devis) this.versement = Number(this.montant) >= this.devis.total ? 'TOTAL' : 'ACOMPTE';
  }

  /** Vrai si le numéro qui a payé doit être saisi (Orange Money, Moov Money, Wave). */
  get numeroRequis() {
    return numeroPayeurRequis(this.moyen);
  }

  peutValider() {
    return (
      !!this.session && !!this.devis?.disponible && this.cguAcceptees && !!this.client.prenom.trim() && !!this.client.nom.trim() &&
      this.client.telephone.replace(/\D/g, '').length >= 8 && this.montant > 0 && (this.moyen === 'ESPECES' || !!this.reference.trim()) &&
      (!this.numeroRequis || this.telephonePayeur.length === 8)
    );
  }

  valider() {
    if (!this.f) return;
    this.envoi = true;
    this.erreur = '';
    const ref = this.moyen === 'ESPECES' ? undefined : this.reference.trim();
    const telephonePayeur = this.numeroRequis ? this.telephonePayeur : undefined;
    this.api
      .reserverGuichet({
        ...this.f.demande(),
        client: this.client,
        droitImage: this.droitImage,
        cguAcceptees: this.cguAcceptees,
        notes: this.notes || undefined,
        paiement: { moyen: this.moyen, montant: Number(this.montant), referenceExterne: ref, telephonePayeur },
        ...(this.encaisserCaution && this.devis?.caution ? { paiementCaution: { moyen: this.moyen, referenceExterne: ref, telephonePayeur } } : {}),
      })
      .subscribe({
        next: (r) => this.router.navigate(['/gestion/reservations', r.id], { queryParams: { nouvelle: 1 } }),
        error: (e) => {
          this.envoi = false;
          this.erreur = messageErreur(e);
          this.derniereCle = '';
          this.recalculer();
        },
      });
  }
}
