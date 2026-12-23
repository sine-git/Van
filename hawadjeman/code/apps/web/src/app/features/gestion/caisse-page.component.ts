import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService, messageErreur } from '../../core/api.service';
import { ouvrirBlob, PIPES } from '../../core/format';
import { SessionCaisse } from '../../core/models';

/** Ouverture / clôture de caisse, et détail d'une session (aussi utilisé par l'admin). */
@Component({
  selector: 'app-caisse-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ...PIPES],
  template: `
    <div class="page-head">
      <div><h1>{{ consultation ? 'Session de caisse' : 'Ma caisse' }}</h1>
        <p *ngIf="s">{{ s.caissiere.nom }} · ouverte le {{ s.ouverteLe | dateCourte }} à {{ s.ouverteLe | heure }}<span *ngIf="s.fermeeLe"> · fermée à {{ s.fermeeLe | heure }}</span></p></div>
      <span class="statut" [class.statut-CONFIRMEE]="s.statut === 'OUVERTE'" [class.statut-TERMINEE]="s && s.statut !== 'OUVERTE'" *ngIf="s">{{ s.statut === 'OUVERTE' ? 'Ouverte' : 'Fermée' }}</span>
    </div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
    <div class="alert alert-ok" *ngIf="message">{{ message }}</div>

    <section class="card ouvrir" *ngIf="charge && !s && !consultation">
      <h2>Ouvrir ma caisse</h2>
      <p class="muted">Comptez les espèces présentes dans le tiroir avant de commencer.</p>
      <label>Fond de caisse (espèces)</label>
      <input type="number" min="0" [(ngModel)]="fond" />
      <button class="btn btn-emerald" style="margin-top: 12px" (click)="ouvrir()" [disabled]="envoi">Ouvrir la caisse</button>
    </section>

    <ng-container *ngIf="s">
      <div class="grid-4">
        <div class="kpi"><span>Fond initial</span><strong>{{ s.fondInitial | fcfa }}</strong></div>
        <div class="kpi"><span>Total encaissé</span><strong>{{ s.totalEncaisse | fcfa }}</strong></div>
        <div class="kpi"><span>Espèces attendues</span><strong>{{ s.especesTheoriques | fcfa }}</strong></div>
        <div class="kpi" *ngIf="s.ecart !== null"><span>Écart</span><strong [style.color]="s.ecart === 0 ? '' : 'var(--hdp-danger)'">{{ s.ecart | fcfa }}</strong></div>
      </div>

      <div class="grid-2" style="margin-top: 14px">
        <section class="card">
          <h3>Par moyen de paiement</h3>
          <div class="empty" *ngIf="!s.parMoyen.length">Aucun encaissement.</div>
          <div class="totaux">
            <div *ngFor="let m of s.parMoyen"><span>{{ m.moyen | libelle: 'moyen' }} ({{ m.nombre }})</span><span>{{ m.montant | fcfa }}</span></div>
          </div>
        </section>
        <section class="card" *ngIf="s.statut === 'OUVERTE' && !consultation">
          <h3>Clôturer</h3>
          <label>Espèces comptées dans le tiroir</label>
          <input type="number" min="0" [(ngModel)]="comptees" />
          <p class="small" *ngIf="comptees !== null && comptees !== undefined">Écart : <strong>{{ comptees - s.especesTheoriques | fcfa }}</strong></p>
          <label style="margin-top: 8px">Commentaire</label>
          <input [(ngModel)]="commentaire" maxlength="300" />
          <button class="btn btn-danger" style="margin-top: 12px" (click)="cloturer()" [disabled]="envoi || comptees === null">Clôturer la caisse</button>
        </section>
        <section class="card" *ngIf="s.commentaire"><h3>Commentaire</h3><p>{{ s.commentaire }}</p></section>
      </div>

      <section class="card" style="margin-top: 14px">
        <h3>Encaissements</h3>
        <div class="table-wrap">
          <table class="table">
            <tr><th>Heure</th><th>Réservation</th><th>Client</th><th>Nature</th><th>Moyen</th><th class="right">Montant</th><th>Reçu</th></tr>
            <tr *ngFor="let e of s.encaissements">
              <td>{{ e.encaisseLe | heure }}</td>
              <td><a [routerLink]="['/gestion/reservations', e.reservation.id]">{{ e.reservation.reference }}</a></td>
              <td>{{ e.reservation.client.prenom }} {{ e.reservation.client.nom }}</td>
              <td><span class="tag tag-nature-{{ e.nature }}">{{ e.nature | libelle: 'nature' }}</span></td>
              <td>
                <span class="tag tag-moyen-{{ e.moyen }}">{{ e.moyen | libelle: 'moyen' }}</span>
                <div class="muted small" style="margin-top: 4px" *ngIf="e.telephonePayeur">{{ e.telephonePayeur }}</div>
                <div class="muted small" style="margin-top: 4px" *ngIf="e.referenceExterne">{{ e.referenceExterne }}</div>
              </td>
              <td class="right strong">{{ e.montant | fcfa }}</td>
              <td><button class="btn-link" *ngIf="e.recu" (click)="recu(e.recu.numero)">{{ e.recu.numero }}</button></td>
            </tr>
          </table>
        </div>
        <div class="empty" *ngIf="!s.encaissements.length">Aucun encaissement pour l'instant.</div>
      </section>
    </ng-container>
  `,
  styles: [`.ouvrir { max-width: 420px; }`],
})
export class CaissePageComponent implements OnInit {
  s: SessionCaisse | null = null;
  charge = false;
  consultation = false;
  fond = 0;
  comptees: number | null = null;
  commentaire = '';
  envoi = false;
  erreur = '';
  message = '';

  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute) {}

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    this.consultation = !!id;
    (id ? this.api.session(id) : this.api.sessionCaisse()).subscribe({
      next: (s) => { this.s = s; this.charge = true; },
      error: (e) => { this.erreur = messageErreur(e); this.charge = true; },
    });
  }

  ouvrir() {
    this.envoi = true;
    this.api.ouvrirCaisse(Number(this.fond)).subscribe({
      next: (s) => { this.s = s; this.envoi = false; this.message = 'Caisse ouverte.'; },
      error: (e) => { this.envoi = false; this.erreur = messageErreur(e); },
    });
  }

  cloturer() {
    if (this.comptees === null || !confirm('Clôturer la caisse ? Vous ne pourrez plus encaisser sur cette session.')) return;
    this.envoi = true;
    this.api.cloturerCaisse(Number(this.comptees), this.commentaire || undefined).subscribe({
      next: (s) => { this.s = s; this.envoi = false; this.message = 'Caisse clôturée.'; },
      error: (e) => { this.envoi = false; this.erreur = messageErreur(e); },
    });
  }

  recu(numero: string) {
    this.api.pdf('recus', numero).subscribe(ouvrirBlob);
  }
}
