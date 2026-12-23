import { CommonModule, Location } from '@angular/common';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiService, messageErreur } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { MOYENS, numeroPayeurRequis, ouvrirBlob, PIPES } from '../../core/format';
import { MoyenPaiement, Reservation } from '../../core/models';
import { ChampNumeroPayeurComponent } from '../../shared/champ-numero-payeur.component';

type Action = 'solde' | 'caution' | 'restitution' | 'annulation' | 'remboursement' | 'remise';

/** Fiche d'une réservation : état financier, encaissements, caution, actions. */
@Component({
  selector: 'app-reservation-detail-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ChampNumeroPayeurComponent, ...PIPES],
  template: `
    <!-- Hors du bloc de la fiche : le retour reste possible si la réservation ne se charge pas. -->
    <button type="button" class="btn btn-outline btn-sm retour" (click)="retour()"><span aria-hidden="true">←</span> Retour</button>
    <div class="alert alert-error" *ngIf="erreur && !action">{{ erreur }}</div>
    <div class="alert alert-ok" *ngIf="message">{{ message }}</div>
    <ng-container *ngIf="r">
      <div class="page-head">
        <div>
          <h1>{{ r.reference }} <span class="statut statut-{{ r.statut }}">{{ r.statut | libelle: 'statut' }}</span></h1>
          <p>{{ r.typeEvenement.nom }}<span *ngIf="r.libelleEvenement"> ({{ r.libelleEvenement }})</span><span *ngIf="r.creneau"> · {{ r.creneau.libelle }}</span> · {{ r.zone?.nom || 'Sans espace' }}
            · {{ r.canal === 'EN_LIGNE' ? 'En ligne' : 'Guichet' }}<span *ngIf="r.creePar"> par {{ r.creePar.nom }}</span></p>
        </div>
        <div class="row">
          <button class="btn btn-outline btn-sm" *ngIf="r.facture" (click)="pdf('factures', r.facture.numero)">Facture {{ r.facture.numero }}</button>
          <button class="btn btn-outline btn-sm" *ngIf="dernierRecu as n" (click)="pdf('recus', n)">Dernier reçu</button>
        </div>
      </div>

      <div class="layout">
        <div class="stack">
          <section class="card">
            <div class="grid-3 small">
              <div><span class="muted">Date</span><br /><strong>{{ r.debut | dateLongue }}</strong></div>
              <div><span class="muted">Horaires</span><br /><strong>{{ r.debut | heure }} → {{ r.finPrevue | heure }}</strong><span class="muted" *ngIf="r.heuresSup"> ({{ r.heuresSup }} h sup)</span></div>
              <div><span class="muted">Invités</span><br /><strong>{{ r.nbPersonnes }}</strong></div>
              <div><span class="muted">Client</span><br /><strong>{{ r.client.prenom }} {{ r.client.nom }}</strong><br />
                <a class="telephone" [href]="'tel:' + r.client.telephone" title="Appeler le client"><span aria-hidden="true">✆</span> {{ telephoneLisible(r.client.telephone) }}</a></div>
              <div><span class="muted">Historique client</span><br />{{ r.client.nbReservations }} réserv. · <span [class.risque]="r.client.nbAnnulations >= 2">{{ r.client.nbAnnulations }} annul.</span></div>
              <div><span class="muted">Droit à l'image</span><br />{{ r.droitImage ? 'Accepté' : 'Refusé' }}</div>
            </div>
            <p class="small" *ngIf="r.notes"><span class="muted">Notes :</span> {{ r.notes }}</p>
            <p class="small alert alert-error" *ngIf="r.motifAnnulation">Annulée : {{ r.motifAnnulation }}</p>
          </section>

          <section class="card">
            <h3>Prestations</h3>
            <table class="table">
              <tr *ngFor="let l of r.lignes"><td>{{ l.libelle }}<span class="muted" *ngIf="l.quantite > 1"> × {{ l.quantite }}</span></td><td class="right">{{ l.montant | fcfa }}</td></tr>
            </table>
            <div *ngIf="r.prestataires.length" class="small" style="margin-top: 10px">
              <strong>Prestataires externes :</strong>
              <div *ngFor="let p of r.prestataires">{{ p.type === 'TRAITEUR' ? 'Traiteur' : 'Décorateur' }} : {{ p.nom }} ({{ p.telephone }})</div>
            </div>
            <div *ngIf="r.facture?.avoirs?.length" class="small" style="margin-top: 10px">
              <strong>Avoirs :</strong>
              <div *ngFor="let a of r.facture!.avoirs">{{ a.numero }} — {{ a.montant | fcfa }} — {{ a.motif }}</div>
            </div>
          </section>

          <section class="card">
            <h3>Encaissements</h3>
            <div class="table-wrap">
              <table class="table">
                <tr><th>Date</th><th>Nature</th><th>Moyen</th><th>Par</th><th class="right">Montant</th><th>Reçu</th></tr>
                <tr *ngFor="let e of r.encaissements">
                  <td>{{ e.encaisseLe | dateCourte }} {{ e.encaisseLe | heure }}</td>
                  <td>
                    <span class="tag tag-nature-{{ e.nature }}">{{ e.nature | libelle: 'nature' }}</span>
                    <div class="muted small" style="margin-top: 4px" *ngIf="e.commentaire">{{ e.commentaire }}</div>
                  </td>
                  <td>
                    <span class="tag tag-moyen-{{ e.moyen }}">{{ e.moyen | libelle: 'moyen' }}</span>
                    <div class="muted small" style="margin-top: 4px" *ngIf="e.telephonePayeur">{{ e.telephonePayeur }}</div>
                    <div class="muted small" style="margin-top: 4px" *ngIf="e.referenceExterne">{{ e.referenceExterne }}</div>
                  </td>
                  <td>
                    <span class="tag" [class.tag-canal-ligne]="!e.encaissePar" [class.tag-canal-guichet]="!!e.encaissePar">
                      {{ e.encaissePar?.nom || 'En ligne' }}
                    </span>
                  </td>
                  <td class="right strong">{{ e.montant | fcfa }}</td>
                  <td><button class="btn-link" *ngIf="e.recu" (click)="pdf('recus', e.recu.numero)">{{ e.recu.numero }}</button></td>
                </tr>
              </table>
            </div>
            <div class="empty" *ngIf="!r.encaissements.length">Aucun encaissement.</div>
          </section>
        </div>

        <aside class="stack">
          <section class="card">
            <div class="totaux">
              <div class="grand"><span>Total</span><span>{{ r.totalFige | fcfa }}</span></div>
              <div><span>Payé</span><span>{{ r.montantPaye | fcfa }}</span></div>
              <div class="strong"><span>Reste à payer</span><span>{{ r.statut === 'ANNULEE' ? '—' : (r.soldeRestant | fcfa) }}</span></div>
              <div class="small muted" *ngIf="r.soldeRestant > 0 && r.statut === 'ACOMPTE_VERSE'"><span>À régler avant</span><span>{{ r.dateLimiteSolde | dateCourte }} {{ r.dateLimiteSolde | heure }}</span></div>
            </div>
            <div class="stack" style="margin-top: 14px">
              <button class="btn btn-gold" *ngIf="peutSolder" (click)="ouvrirAction('solde')">Encaisser le solde</button>
            </div>
          </section>

          <section class="card" *ngIf="r.caution">
            <h3>Caution</h3>
            <div class="totaux">
              <div><span>Montant</span><span>{{ r.caution.montant | fcfa }}</span></div>
              <div><span>Statut</span><span>{{ r.caution.statut | libelle: 'caution' }}</span></div>
              <div *ngIf="r.caution.montantRetenu"><span>Retenue</span><span>{{ r.caution.montantRetenu | fcfa }}</span></div>
            </div>
            <p class="small muted" *ngIf="r.caution.motifRetenue">{{ r.caution.motifRetenue }}</p>
            <button class="btn btn-emerald full" *ngIf="r.caution.statut === 'DUE' && r.statut !== 'ANNULEE'" (click)="ouvrirAction('caution')">Encaisser la caution</button>
            <button class="btn btn-outline full" *ngIf="r.caution.statut === 'ENCAISSEE'" (click)="ouvrirAction('restitution')">Restituer la caution</button>
          </section>

          <section class="card" *ngIf="auth.estAdmin && r.statut !== 'ANNULEE'">
            <h3>Administration</h3>
            <div class="stack">
              <button class="btn btn-outline" *ngIf="r.statut !== 'TERMINEE'" (click)="ouvrirAction('remise')">Accorder une remise</button>
              <button class="btn btn-outline" *ngIf="r.montantPaye > 0" (click)="ouvrirAction('remboursement')">Rembourser</button>
              <button class="btn btn-danger" *ngIf="r.statut !== 'TERMINEE'" (click)="ouvrirAction('annulation')">Annuler la réservation</button>
            </div>
          </section>
          <section class="card" *ngIf="auth.estAdmin && r.statut === 'ANNULEE' && r.montantPaye > 0">
            <h3>Administration</h3>
            <button class="btn btn-outline full" (click)="ouvrirAction('remboursement')">Rembourser</button>
          </section>
        </aside>
      </div>
    </ng-container>

    <dialog #dlg class="modal" (close)="action = null">
      <form class="modal-body" *ngIf="action" (ngSubmit)="executer()">
        <h3>{{ titres[action] }}</h3>
        <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
        <div *ngIf="action === 'annulation'" class="alert alert-warn small">
          La zone sera libérée. La partie non payée de la facture sera annulée par un avoir ; les sommes déjà versées restent acquises sauf remboursement.
        </div>
        <div *ngIf="['solde', 'caution', 'restitution', 'remboursement', 'remise'].includes(action)">
          <label>{{ action === 'restitution' ? 'Montant retenu' : 'Montant' }}</label>
          <input name="montant" type="number" min="0" [(ngModel)]="form.montant" />
          <p class="field-hint" *ngIf="action === 'restitution'">0 = restitution complète. À rendre au client : {{ (r!.caution!.montant - form.montant) | fcfa }}.</p>
        </div>
        <div *ngIf="['solde', 'caution', 'restitution', 'remboursement'].includes(action)">
          <label>Moyen</label>
          <select name="moyen" [(ngModel)]="form.moyen"><option *ngFor="let m of moyens" [value]="m">{{ m | libelle: 'moyen' }}</option></select>
        </div>
        <app-champ-numero-payeur *ngIf="numeroRequis" [(valeur)]="form.telephonePayeur"></app-champ-numero-payeur>
        <div *ngIf="['solde', 'caution'].includes(action) && form.moyen !== 'ESPECES'">
          <label>Référence de la transaction *</label><input name="ref" [(ngModel)]="form.reference" maxlength="80" />
        </div>
        <div *ngIf="['restitution', 'annulation', 'remboursement', 'remise'].includes(action)">
          <label>Motif {{ action === 'restitution' ? '(obligatoire si retenue)' : '*' }}</label><input name="motif" [(ngModel)]="form.motif" maxlength="300" />
        </div>
        <label class="check" *ngIf="action === 'annulation'"><input name="compter" type="checkbox" [(ngModel)]="form.compter" /> Compter cette annulation dans l'historique du client</label>
        <div class="row" style="justify-content: flex-end">
          <button type="button" class="btn btn-outline" (click)="dlg.close()">Fermer</button>
          <button class="btn" [class.btn-danger]="action === 'annulation'" [class.btn-emerald]="action !== 'annulation'" [disabled]="envoi || (numeroRequis && form.telephonePayeur.length !== 8)">Confirmer</button>
        </div>
      </form>
    </dialog>
  `,
  styles: [`
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start; }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
    .page-head h1 { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .retour { margin-bottom: 18px; }
    .telephone { display: inline-flex; align-items: center; gap: 8px; margin-top: 8px; padding: 7px 14px; border-radius: 10px; background: var(--hdp-emerald); color: #fff; font-size: 16px; font-weight: 700; white-space: nowrap; text-decoration: none; }
    .telephone span { color: var(--hdp-gold-light); }
    .telephone:hover { background: var(--hdp-emerald-3); color: #fff; }
    .full { width: 100%; margin-top: 12px; }
    .risque { color: var(--hdp-danger); font-weight: 700; }
  `],
})
export class ReservationDetailPageComponent implements OnInit {
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;
  r: Reservation | null = null;
  erreur = '';
  message = '';
  envoi = false;
  action: Action | null = null;
  moyens = MOYENS;
  form = { montant: 0, moyen: 'ESPECES' as MoyenPaiement, reference: '', telephonePayeur: '', motif: '', compter: true };
  titres: Record<Action, string> = {
    solde: 'Encaisser le solde',
    caution: 'Encaisser la caution',
    restitution: 'Restituer la caution',
    annulation: 'Annuler la réservation',
    remboursement: 'Rembourser le client',
    remise: 'Accorder une remise',
  };

  /** Vrai si l'utilisateur vient d'une autre page de l'espace gestion (planning, caisse, liste…). */
  private readonly pagePrecedente: boolean;

  constructor(
    private readonly api: ApiService,
    readonly auth: AuthService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly location: Location,
  ) {
    // À lire ici : la navigation en cours n'est plus disponible une fois la page affichée.
    const origine = this.router.getCurrentNavigation()?.previousNavigation?.finalUrl?.toString() ?? '';
    this.pagePrecedente = origine.startsWith('/gestion') && !origine.startsWith('/gestion/connexion');
  }

  /** Page précédente, ou liste des réservations si la fiche a été ouverte directement (lien, actualisation, connexion). */
  retour() {
    if (this.pagePrecedente) this.location.back();
    else this.router.navigate(['/gestion/reservations']);
  }

  /** "+22370000001" → "+223 70 00 00 01" ; un numéro étranger est affiché tel quel. */
  telephoneLisible(telephone: string) {
    return telephone.replace(/^\+223(\d{2})(\d{2})(\d{2})(\d{2})$/, '+223 $1 $2 $3 $4');
  }

  /** Vrai pour un solde ou une caution reçus par Orange Money, Moov Money ou Wave. */
  get numeroRequis() {
    return (this.action === 'solde' || this.action === 'caution') && numeroPayeurRequis(this.form.moyen);
  }

  get peutSolder() {
    return !!this.r && this.r.soldeRestant > 0 && ['ACOMPTE_VERSE', 'ATTENTE_VIREMENT', 'EN_COURS_PAIEMENT'].includes(this.r.statut);
  }

  get dernierRecu(): string | null {
    return this.r?.encaissements.find((e) => e.recu)?.recu?.numero ?? null;
  }

  ngOnInit() {
    if (this.route.snapshot.queryParamMap.get('nouvelle')) this.message = 'Réservation enregistrée. Imprimez le reçu et la facture pour le client.';
    this.route.paramMap.subscribe((p) => this.charger(p.get('id')!));
  }

  charger(id: string) {
    this.api.reservation(id).subscribe({ next: (r) => (this.r = r), error: (e) => (this.erreur = messageErreur(e)) });
  }

  pdf(type: 'factures' | 'recus', numero: string) {
    this.api.pdf(type, numero).subscribe({ next: ouvrirBlob, error: (e) => (this.erreur = messageErreur(e)) });
  }

  ouvrirAction(a: Action) {
    if (!this.r) return;
    this.erreur = '';
    this.action = a;
    const montant = a === 'solde' ? this.r.soldeRestant : a === 'caution' ? this.r.caution?.montant ?? 0 : a === 'remboursement' ? this.r.montantPaye : 0;
    this.form = { montant, moyen: 'ESPECES', reference: '', telephonePayeur: '', motif: '', compter: true };
    setTimeout(() => this.dlg.nativeElement.showModal());
  }

  executer() {
    if (!this.r || !this.action) return;
    const f = this.form;
    const id = this.r.id;
    const ref = f.moyen === 'ESPECES' ? undefined : f.reference.trim() || undefined;
    const telephonePayeur = this.numeroRequis ? f.telephonePayeur : undefined;
    const appels: Record<Action, () => Observable<Reservation>> = {
      solde: () => this.api.encaisser(id, { nature: this.r!.montantPaye === 0 ? 'TOTAL' : 'SOLDE', moyen: f.moyen, montant: Number(f.montant), referenceExterne: ref, telephonePayeur }),
      caution: () => this.api.encaisser(id, { nature: 'CAUTION', moyen: f.moyen, montant: Number(f.montant), referenceExterne: ref, telephonePayeur }),
      restitution: () => this.api.restituerCaution(id, { montantRetenu: Number(f.montant), motif: f.motif || undefined, moyen: f.moyen }),
      annulation: () => this.api.annuler(id, f.motif, f.compter),
      remboursement: () => this.api.rembourser(id, { montant: Number(f.montant), moyen: f.moyen, motif: f.motif }),
      remise: () => this.api.remise(id, { montant: Number(f.montant), motif: f.motif }),
    };
    this.envoi = true;
    this.erreur = '';
    appels[this.action]().subscribe({
      next: (r) => {
        this.r = r;
        this.envoi = false;
        this.message = `${this.titres[this.action!]} : fait.`;
        this.dlg.nativeElement.close();
      },
      error: (e) => {
        this.envoi = false;
        this.erreur = messageErreur(e);
      },
    });
  }
}
