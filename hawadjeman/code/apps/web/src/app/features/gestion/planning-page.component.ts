import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, messageErreur } from '../../core/api.service';
import { ajouterJours, jourIso, PIPES } from '../../core/format';
import { PlanningLigne, Zone } from '../../core/models';

/** Planning de la semaine : une ligne par jour, une colonne par espace. */
@Component({
  selector: 'app-planning-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ...PIPES],
  template: `
    <div class="page-head">
      <div><h1>Planning</h1><p>Semaine du {{ du | dateLongue }}. Les plages grisées incluent le temps de rangement.</p></div>
      <div class="row">
        <button class="btn btn-outline btn-sm" (click)="decaler(-7)">← Semaine précédente</button>
        <input type="date" [(ngModel)]="du" (change)="charger()" style="width: auto" />
        <button class="btn btn-outline btn-sm" (click)="du = aujourdhui; charger()">Aujourd'hui</button>
        <button class="btn btn-outline btn-sm" (click)="decaler(7)">Semaine suivante →</button>
      </div>
    </div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>

    <div class="card table-wrap">
      <table class="table planning">
        <tr>
          <th>Jour</th>
          <th *ngFor="let z of zones">{{ z.nom }}</th>
          <th>Sans espace</th>
        </tr>
        <tr *ngFor="let j of jours" [class.today]="j === aujourdhui">
          <td class="jour">{{ j | dateLongue }}</td>
          <td *ngFor="let z of colonnes">
            <a class="resa statut-{{ r.statut }}" *ngFor="let r of cellule(j, z)" [routerLink]="['/gestion/reservations', r.id]">
              <strong>{{ r.debut | heure }}–{{ r.finPrevue | heure }}</strong>
              <span>{{ r.typeEvenement.nom }}<ng-container *ngIf="r.creneau"> · {{ r.creneau.libelle }}</ng-container></span>
              <span>{{ r.client.prenom }} {{ r.client.nom }} · {{ r.nbPersonnes }} p.</span>
              <span class="bloc" *ngIf="r.occupation">Bloqué jusqu'à {{ r.occupation.finBlocage | heure }}</span>
            </a>
          </td>
        </tr>
      </table>
    </div>
  `,
  styles: [`
    .planning td { min-width: 170px; }
    .planning td.jour { min-width: 130px; font-weight: 600; text-transform: capitalize; font-size: 13px; }
    tr.today td { background: #fffbf0; }
    .resa { display: grid; gap: 1px; padding: 7px 9px; border-radius: 8px; margin-bottom: 6px; text-decoration: none; color: inherit; font-size: 12.5px; border-left: 4px solid currentColor; }
    .resa span { color: var(--hdp-text); }
    .resa .bloc { font-size: 11px; color: var(--hdp-muted); }
  `],
})
export class PlanningPageComponent implements OnInit {
  aujourdhui = jourIso();
  du = this.aujourdhui;
  jours: string[] = [];
  zones: Zone[] = [];
  colonnes: (string | null)[] = [];
  lignes: PlanningLigne[] = [];
  erreur = '';

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.api.cataloguePersonnel().subscribe((c) => {
      this.zones = c.zones;
      this.colonnes = [...c.zones.map((z) => z.id), null];
    });
    this.charger();
  }

  decaler(n: number) {
    this.du = ajouterJours(this.du, n);
    this.charger();
  }

  charger() {
    this.jours = Array.from({ length: 7 }, (_, i) => ajouterJours(this.du, i));
    this.api.planning(this.du, ajouterJours(this.du, 6)).subscribe({
      next: (l) => { this.lignes = l.filter((r) => r.statut !== 'ANNULEE'); this.erreur = ''; },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  cellule(jour: string, zoneId: string | null) {
    return this.lignes.filter((r) => jourIso(new Date(r.debut)) === jour && (r.zone?.id ?? null) === zoneId);
  }
}
