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
      <div><h1>Planning</h1><p>Semaine du {{ du | dateLongue }}. « Bloqué jusqu'à » inclut le temps de rangement.</p></div>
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
              <span class="entete">
                <strong class="horaire">{{ r.debut | heure }} – {{ r.finPrevue | heure }}</strong>
                <span class="statut statut-{{ r.statut }}">{{ r.statut | libelle: 'statut' }}</span>
              </span>
              <strong class="client">{{ r.client.prenom }} {{ r.client.nom }}</strong>
              <span class="tags">
                <span class="tag tag-type">{{ r.typeEvenement.nom }}</span>
                <span class="tag" *ngIf="r.creneau">{{ r.creneau.libelle }}</span>
                <span class="tag">{{ r.nbPersonnes }} {{ r.nbPersonnes > 1 ? 'personnes' : 'personne' }}</span>
                <span class="tag tag-bloc" *ngIf="r.occupation" title="Temps de rangement compris">Bloqué jusqu'à {{ r.occupation.finBlocage | heure }}</span>
              </span>
            </a>
          </td>
        </tr>
      </table>
    </div>
  `,
  styles: [`
    .planning td { min-width: 230px; }
    .planning td.jour { min-width: 130px; font-weight: 600; text-transform: capitalize; font-size: 13px; }
    tr.today td { background: #fffbf0; }
    /* La couleur du statut (classe statut-…) ne sert ici qu'au liseré de gauche. */
    .resa { display: grid; gap: 9px; padding: 12px 13px; border-radius: 12px; margin-bottom: 8px; text-decoration: none; background: var(--hdp-surface); border: 1px solid var(--hdp-border-strong); border-left: 5px solid currentColor; box-shadow: var(--sh-1); transition: box-shadow 0.2s; }
    .resa:hover { box-shadow: var(--sh-2); }
    .entete { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 10px; }
    .horaire { font-size: 16px; font-weight: 700; color: var(--hdp-text); white-space: nowrap; }
    .client { font-size: 14px; font-weight: 600; color: var(--hdp-text); overflow-wrap: anywhere; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .tag { padding: 4px 10px; border-radius: 8px; font-size: 12px; font-weight: 600; line-height: 1.4; background: #eef1ef; color: var(--hdp-text); }
    .tag-type { background: var(--hdp-emerald); color: #fff; }
    .tag-bloc { background: #f7efda; color: #6b5422; }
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
