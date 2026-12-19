import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, messageErreur } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ouvrirBlob, PIPES } from '../../core/format';

/** « Mes réservations » : connexion par code SMS, sans mot de passe. */
@Component({
  selector: 'app-espace-client-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ...PIPES],
  template: `
    <div class="container page narrow">
      <div class="page-head">
        <div><h1>Mes réservations</h1><p>Retrouvez vos réservations et factures avec votre numéro de téléphone.</p></div>
        <button class="btn btn-outline btn-sm" *ngIf="auth.client" (click)="deconnecter()">Se déconnecter</button>
      </div>
      <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
      <div class="alert alert-info" *ngIf="info">{{ info }}</div>

      <section class="card" *ngIf="!auth.client">
        <form (ngSubmit)="codeEnvoye ? connexion() : demanderCode()" class="stack">
          <div><label>Téléphone</label><input name="tel" [(ngModel)]="telephone" inputmode="tel" maxlength="30" placeholder="76 12 34 56" [disabled]="codeEnvoye" /></div>
          <div *ngIf="codeEnvoye"><label>Code reçu par SMS</label><input name="code" [(ngModel)]="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" /></div>
          <div class="row">
            <button class="btn btn-emerald" [disabled]="envoi">{{ codeEnvoye ? 'Se connecter' : 'Recevoir un code' }}</button>
            <button type="button" class="btn-link" *ngIf="codeEnvoye" (click)="codeEnvoye = false; code = ''">Changer de numéro</button>
          </div>
        </form>
      </section>

      <ng-container *ngIf="auth.client">
        <p>Bonjour {{ auth.client.profil.prenom }} 👋</p>
        <div class="empty card" *ngIf="reservations.length === 0">Aucune réservation. <a routerLink="/reserver">Réserver</a></div>
        <section class="card resa" *ngFor="let r of reservations">
          <div class="row" style="justify-content: space-between">
            <strong>{{ r.typeEvenement.nom }}<span *ngIf="r.creneau"> · {{ r.creneau.libelle }}</span><span *ngIf="r.zone"> · {{ r.zone.nom }}</span></strong>
            <span class="statut statut-{{ r.statut }}">{{ r.statut | libelle: 'statut' }}</span>
          </div>
          <div class="muted small">{{ r.reference }} · {{ r.debut | dateLongue }}, {{ r.debut | heure }} → {{ r.finPrevue | heure }} · {{ r.nbPersonnes }} pers.</div>
          <div class="row small" style="margin-top: 8px">
            <span>Total <strong>{{ r.totalFige | fcfa }}</strong></span>
            <span>Payé <strong>{{ paye(r) | fcfa }}</strong></span>
            <span *ngIf="r.statut !== 'ANNULEE' && r.totalFige - paye(r) > 0">Reste <strong>{{ r.totalFige - paye(r) | fcfa }}</strong></span>
          </div>
          <div class="row" style="margin-top: 10px">
            <a class="btn btn-outline btn-sm" *ngIf="r.canal === 'EN_LIGNE'" [routerLink]="['/reservation', r.id]">Suivi</a>
            <button class="btn btn-outline btn-sm" *ngIf="r.facture" (click)="facture(r.facture.numero)">Facture {{ r.facture.numero }}</button>
          </div>
        </section>
      </ng-container>
    </div>
  `,
  styles: [`.narrow { max-width: 760px; } .resa { margin-bottom: 12px; }`],
})
export class EspaceClientPageComponent implements OnInit {
  telephone = '';
  code = '';
  codeEnvoye = false;
  envoi = false;
  erreur = '';
  info = '';
  reservations: any[] = [];

  constructor(readonly auth: AuthService, private readonly api: ApiService) {}

  ngOnInit() {
    if (this.auth.client) this.charger();
  }

  demanderCode() {
    this.go(this.api.codeClient(this.telephone), (r) => {
      this.info = r.message;
      this.codeEnvoye = true;
    });
  }

  connexion() {
    this.go(this.api.connexionClient(this.telephone, this.code), (r) => {
      this.auth.connecterClient(r.jeton, r.client);
      this.info = '';
      this.charger();
    });
  }

  charger() {
    this.api.mesReservations().subscribe({ next: (r) => (this.reservations = r), error: (e) => (this.erreur = messageErreur(e)) });
  }

  paye(r: any): number {
    return r.encaissements.filter((e: any) => ['ACOMPTE', 'SOLDE', 'TOTAL', 'REMBOURSEMENT'].includes(e.nature)).reduce((s: number, e: any) => s + e.montant, 0);
  }

  facture(numero: string) {
    this.api.maFacture(numero).subscribe({ next: ouvrirBlob, error: (e) => (this.erreur = messageErreur(e)) });
  }

  deconnecter() {
    this.auth.deconnecterClient();
    this.reservations = [];
    this.codeEnvoye = false;
    this.code = '';
  }

  private go<T>(obs: import('rxjs').Observable<T>, ok: (r: T) => void) {
    this.envoi = true;
    this.erreur = '';
    obs.subscribe({
      next: (r) => {
        this.envoi = false;
        ok(r);
      },
      error: (e) => {
        this.envoi = false;
        this.erreur = messageErreur(e);
      },
    });
  }
}
