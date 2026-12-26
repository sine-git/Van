import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, messageErreur } from '../../../core/api.service';
import { jourIso, LIBELLE_MOYEN, LIBELLE_STATUT, PIPES } from '../../../core/format';

/** Tableau de bord : chiffre d'affaires, répartition, occupation, sommes dues ; export Excel. */
@Component({
  selector: 'app-tableau-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ...PIPES],
  template: `
    <div class="page-head">
      <div><h1>Tableau de bord</h1><p *ngIf="t">Du {{ t.periode.du | dateCourte }} au {{ t.periode.au | dateCourte }}</p></div>
      <div class="row">
        <input type="date" [(ngModel)]="du" style="width: auto" />
        <input type="date" [(ngModel)]="au" style="width: auto" />
        <button class="btn btn-emerald btn-sm" (click)="charger()">Afficher</button>
        <button class="btn btn-outline btn-sm" (click)="exporter()">Exporter (Excel)</button>
      </div>
    </div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>

    <ng-container *ngIf="t">
      <div class="grid-4">
        <div class="kpi"><span>Encaissé sur la période</span><strong>{{ t.chiffreAffaires | fcfa }}</strong></div>
        <div class="kpi"><span>Soldes restant dus</span><strong>{{ t.soldesDus | fcfa }}</strong></div>
        <div class="kpi"><span>Cautions détenues</span><strong>{{ t.cautionsEnCours.montant | fcfa }}</strong><span>{{ t.cautionsEnCours.nombre }} caution(s)</span></div>
        <div class="kpi"><span>Annulations · clients signalés</span><strong>{{ t.annulations }} · {{ t.clientsARisque }}</strong></div>
      </div>

      <div class="grid-3" style="margin-top: 14px">
        <section class="card" *ngFor="let g of groupes">
          <h3>{{ g.titre }}</h3>
          <div class="empty" *ngIf="!t[g.cle].length">—</div>
          <div class="barre" *ngFor="let x of t[g.cle]">
            <div class="row" style="justify-content: space-between"><span>{{ g.libelle ? g.libelle(x.libelle) : x.libelle }}</span><strong>{{ x.montant | fcfa }}</strong></div>
            <div class="jauge"><i [style.width.%]="t.chiffreAffaires ? (100 * x.montant) / t.chiffreAffaires : 0"></i></div>
          </div>
        </section>
        <section class="card">
          <h3>Occupation des espaces</h3>
          <div class="barre" *ngFor="let o of t.occupation">
            <div class="row" style="justify-content: space-between"><span>{{ o.zone }}</span><strong>{{ o.taux }} % <span class="muted small">({{ o.heures }} h)</span></strong></div>
            <div class="jauge"><i [style.width.%]="o.taux"></i></div>
          </div>
          <p class="field-hint">Heures réservées rapportées à 15 h d'ouverture par jour.</p>
        </section>
        <section class="card">
          <h3>Réservations par statut</h3>
          <div class="totaux">
            <div *ngFor="let s of t.reservationsParStatut"><span>{{ statuts[s.statut] }}</span><strong>{{ s.nombre }}</strong></div>
          </div>
          <a routerLink="/gestion/reservations" class="small">Voir les réservations →</a>
        </section>
      </div>
    </ng-container>
  `,
  styles: [`
    .barre { margin-bottom: 10px; font-size: 13.5px; }
    .jauge { height: 7px; background: #eef1f0; border-radius: 99px; overflow: hidden; margin-top: 4px; }
    .jauge i { display: block; height: 100%; background: var(--hdp-gold); border-radius: 99px; }
  `],
})
export class TableauPageComponent implements OnInit {
  t: any = null;
  du = jourIso().slice(0, 8) + '01';
  au = jourIso();
  erreur = '';
  statuts: Record<string, string> = LIBELLE_STATUT;
  groupes: { titre: string; cle: string; libelle?: (v: string) => string }[] = [
    { titre: 'Par moyen de paiement', cle: 'parMoyen', libelle: (v) => (LIBELLE_MOYEN as Record<string, string>)[v] ?? v },
    { titre: 'Par canal', cle: 'parCanal', libelle: (v) => (v === 'EN_LIGNE' ? 'En ligne' : 'Guichet') },
    { titre: 'Par espace', cle: 'parZone' },
    { titre: 'Par type d’événement', cle: 'parType' },
    { titre: 'Par caissière', cle: 'parCaissiere' },
  ];

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.charger();
  }

  charger() {
    this.api.tableauDeBord(this.du, this.au).subscribe({ next: (t) => { this.t = t; this.erreur = ''; }, error: (e) => (this.erreur = messageErreur(e)) });
  }

  exporter() {
    this.api.exportExcel(this.du, this.au).subscribe({
      next: (b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = `reservations-${this.du}-${this.au}.xlsx`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }
}
