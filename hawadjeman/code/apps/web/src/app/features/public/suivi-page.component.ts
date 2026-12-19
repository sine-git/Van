import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService, messageErreur } from '../../core/api.service';
import { PIPES } from '../../core/format';
import { MoyenPaiement, SuiviPublic, Transaction } from '../../core/models';

/** Page de suivi d'une réservation en ligne : paiement mobile money, état, facture. */
@Component({
  selector: 'app-suivi-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ...PIPES],
  template: `
    <div class="container page narrow">
      <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
      <ng-container *ngIf="r">
        <div class="page-head">
          <div>
            <h1>Réservation {{ r.reference }}</h1>
            <p>{{ r.typeEvenement }}<span *ngIf="r.creneau"> · {{ r.creneau }}</span><span *ngIf="r.zone"> · {{ r.zone }}</span></p>
          </div>
          <span class="statut statut-{{ r.statut }}">{{ r.statut | libelle: 'statut' }}</span>
        </div>

        <!-- Paiement mobile money -->
        <section class="card" *ngIf="r.statut === 'EN_COURS_PAIEMENT'">
          <h2>Payer {{ r.soldeRestant | fcfa }}</h2>
          <p class="muted" *ngIf="restant !== null">Créneau réservé encore <strong>{{ restant }}</strong>. Passé ce délai, il sera libéré.</p>

          <ng-container *ngIf="!transaction || transaction.statut === 'ECHEC' || transaction.statut === 'EXPIREE'">
            <div class="alert alert-error" *ngIf="transaction?.statut === 'ECHEC'">Paiement refusé{{ transaction?.message ? ' : ' + transaction?.message : '' }}. Vous pouvez réessayer.</div>
            <label>Opérateur</label>
            <div class="chips">
              <button type="button" class="chip" *ngFor="let o of operateurs" [class.on]="operateur === o.code" (click)="operateur = o.code">{{ o.nom }}</button>
            </div>
            <div style="margin-top: 12px">
              <label>Numéro qui paie</label>
              <input [(ngModel)]="telephone" inputmode="tel" maxlength="30" />
            </div>
            <button class="btn btn-gold full" (click)="payer()" [disabled]="envoi || !numeroValide()">
              {{ envoi ? 'Envoi…' : 'Recevoir la demande de paiement' }}
            </button>
          </ng-container>

          <ng-container *ngIf="transaction && (transaction.statut === 'EN_ATTENTE' || transaction.statut === 'INITIEE')">
            <div class="alert alert-info">
              <strong>Validez le paiement sur votre téléphone.</strong><br />
              Une demande de {{ transaction.montant | fcfa }} vous a été envoyée par {{ transaction.operateur | libelle: 'moyen' }}. Cette page se met à jour toute seule.
            </div>
            <div class="simu" *ngIf="transaction.simulation">
              <span class="small"><strong>Mode test</strong> — aucun opérateur réel n'est branché. Simuler la réponse :</span>
              <div class="row">
                <button class="btn btn-emerald btn-sm" (click)="simuler('SUCCES')">Paiement accepté</button>
                <button class="btn btn-outline btn-sm" (click)="simuler('ECHEC')">Paiement refusé</button>
              </div>
            </div>
          </ng-container>
        </section>

        <section class="card" *ngIf="r.statut === 'ATTENTE_VIREMENT'">
          <h2>Virement à effectuer : {{ r.soldeRestant | fcfa }}</h2>
          <p>Indiquez la référence <strong>{{ r.reference }}</strong> dans le libellé du virement.</p>
          <pre class="rib">{{ r.coordonneesVirement }}</pre>
          <p class="muted small" *ngIf="r.expireLe">Créneau réservé jusqu'au {{ r.expireLe | dateLongue }} à {{ r.expireLe | heure }}.</p>
        </section>

        <div class="alert alert-ok" *ngIf="r.statut === 'CONFIRMEE'">
          <strong>Votre réservation est confirmée.</strong> Un SMS de confirmation vous a été envoyé. Rendez-vous le {{ r.debut | dateLongue }}.
        </div>
        <div class="alert alert-error" *ngIf="r.statut === 'ANNULEE'">Cette réservation est annulée{{ r.motifAnnulation ? ' : ' + r.motifAnnulation : '' }}.
          <a routerLink="/reserver">Faire une nouvelle demande</a></div>

        <section class="card">
          <h2>Récapitulatif</h2>
          <div class="grid-2 small">
            <div><span class="muted">Date</span><br /><strong>{{ r.debut | dateLongue }}</strong></div>
            <div><span class="muted">Horaires</span><br /><strong>{{ r.debut | heure }} → {{ r.fin | heure }}</strong></div>
            <div><span class="muted">Client</span><br /><strong>{{ r.client.prenom }} {{ r.client.nom }}</strong> · {{ r.client.telephone }}</div>
            <div><span class="muted">Invités</span><br /><strong>{{ r.nbPersonnes }}</strong></div>
          </div>
          <table class="table" style="margin-top: 14px">
            <tr *ngFor="let l of r.lignes"><td>{{ l.libelle }}<span class="muted" *ngIf="l.quantite > 1"> × {{ l.quantite }}</span></td><td class="right">{{ l.montant | fcfa }}</td></tr>
          </table>
          <div class="totaux" style="margin-top: 10px">
            <div class="grand"><span>Total</span><span>{{ r.total | fcfa }}</span></div>
            <div><span>Payé</span><span>{{ r.montantPaye | fcfa }}</span></div>
            <div><span>Reste</span><span>{{ r.soldeRestant | fcfa }}</span></div>
            <div *ngIf="r.caution"><span>Caution prestataires (à verser sur place)</span><span>{{ r.caution.montant | fcfa }} · {{ r.caution.statut | libelle: 'caution' }}</span></div>
          </div>
          <a class="btn btn-outline" style="margin-top: 14px" *ngIf="r.facture" [href]="urlFacture" target="_blank" rel="noopener">Télécharger la facture {{ r.facture }}</a>
        </section>
        <p class="muted small">Gardez le lien de cette page : il vous permet de suivre votre réservation.</p>
      </ng-container>
    </div>
  `,
  styles: [`
    .narrow { max-width: 760px; }
    .full { width: 100%; margin-top: 14px; padding: 12px; }
    .simu { border: 1px dashed var(--hdp-gold); border-radius: 10px; padding: 12px; display: grid; gap: 8px; background: #fffbf0; }
    .rib { white-space: pre-wrap; background: #f6f8f7; padding: 12px; border-radius: 8px; font-family: inherit; }
    section.card { margin-bottom: 14px; }
  `],
})
export class SuiviPageComponent implements OnInit, OnDestroy {
  r: SuiviPublic | null = null;
  transaction: Transaction | null = null;
  erreur = '';
  envoi = false;
  restant: string | null = null;
  operateur: MoyenPaiement = 'ORANGE_MONEY';
  telephone = '';
  urlFacture = '';
  operateurs: { code: MoyenPaiement; nom: string }[] = [
    { code: 'ORANGE_MONEY', nom: 'Orange Money' },
    { code: 'MOOV_MONEY', nom: 'Moov Money' },
    { code: 'WAVE', nom: 'Wave' },
  ];
  private id = '';
  private minuterie?: ReturnType<typeof setInterval>;
  private sondage?: ReturnType<typeof setInterval>;
  private cle = crypto.randomUUID();

  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute) {}

  ngOnInit() {
    this.id = this.route.snapshot.paramMap.get('id')!;
    this.urlFacture = this.api.urlFacturePublique(this.id);
    this.charger(true);
    this.minuterie = setInterval(() => this.compte(), 1000);
  }

  ngOnDestroy() {
    clearInterval(this.minuterie);
    clearInterval(this.sondage);
  }

  charger(premier = false) {
    this.api.suivi(this.id).subscribe({
      next: (r) => {
        this.r = r;
        if (premier) {
          this.telephone = r.client.telephone.replace(/^\+223/, '');
          const t = r.derniereTransaction;
          if (t && (t.statut === 'EN_ATTENTE' || t.statut === 'INITIEE')) this.suivreTransaction(t.id);
        }
        if (r.statut !== 'EN_COURS_PAIEMENT') clearInterval(this.sondage);
        this.compte();
      },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  payer() {
    this.envoi = true;
    this.erreur = '';
    if (this.transaction && this.transaction.statut !== 'EN_ATTENTE') this.cle = crypto.randomUUID();
    this.api.payer(this.id, this.operateur, this.telephone, this.cle).subscribe({
      next: (t) => {
        this.envoi = false;
        this.transaction = t;
        this.suivreTransaction(t.id);
      },
      error: (e) => {
        this.envoi = false;
        this.erreur = messageErreur(e);
      },
    });
  }

  simuler(statut: 'SUCCES' | 'ECHEC') {
    if (!this.transaction) return;
    this.api.simuler(this.transaction.id, statut).subscribe({
      next: (t) => {
        this.transaction = t;
        this.charger();
      },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  private suivreTransaction(id: string) {
    clearInterval(this.sondage);
    const verifier = () =>
      this.api.transaction(id).subscribe((t) => {
        this.transaction = t;
        if (t.statut !== 'EN_ATTENTE' && t.statut !== 'INITIEE') {
          clearInterval(this.sondage);
          this.charger();
        }
      });
    verifier();
    this.sondage = setInterval(verifier, 4000);
  }

  numeroValide() {
    return this.telephone.replace(/\D/g, '').length >= 8;
  }

  private compte() {
    if (!this.r?.expireLe || this.r.statut !== 'EN_COURS_PAIEMENT') {
      this.restant = null;
      return;
    }
    const ms = new Date(this.r.expireLe).getTime() - Date.now();
    if (ms <= 0) {
      this.restant = null;
      if (this.r.statut === 'EN_COURS_PAIEMENT') this.charger();
      return;
    }
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    this.restant = `${m} min ${String(s).padStart(2, '0')} s`;
  }
}
