import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService, messageErreur } from '../../core/api.service';
import { LIBELLE_STATUT, PIPES } from '../../core/format';
import { ReservationListe } from '../../core/models';

/** Liste des réservations (recherche) ou des sommes à percevoir (soldes et cautions). */
@Component({
  selector: 'app-reservations-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ...PIPES],
  template: `
    <div class="page-head">
      <div>
        <h1>{{ aPercevoir ? 'À percevoir' : 'Réservations' }}</h1>
        <p *ngIf="aPercevoir">Soldes restant dus et cautions à encaisser ou restituer, par date d'événement.</p>
      </div>
      <div class="kpi" *ngIf="aPercevoir"><span>Total des soldes</span><strong>{{ totalSoldes | fcfa }}</strong></div>
      <div class="exports" *ngIf="!aPercevoir">
        <button type="button" class="btn btn-outline btn-sm" (click)="exporter('pdf')" [disabled]="!liste.length || exportEnCours">
          <svg class="ico ico-pdf" viewBox="0 0 24 24" aria-hidden="true"><path class="feuille" d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path class="pli" d="M14 2v5h5"/><rect class="etiquette" x="1.5" y="12" width="17" height="8" rx="1.5"/><text x="10" y="18.3">PDF</text></svg>
          {{ exportEnCours === 'pdf' ? 'Export…' : 'Exporter en PDF' }}
        </button>
        <button type="button" class="btn btn-outline btn-sm" (click)="exporter('xlsx')" [disabled]="!liste.length || exportEnCours">
          <svg class="ico ico-xls" viewBox="0 0 24 24" aria-hidden="true"><path class="feuille" d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path class="pli" d="M14 2v5h5"/><rect class="etiquette" x="1.5" y="12" width="17" height="8" rx="1.5"/><text x="10" y="18.3">XLS</text></svg>
          {{ exportEnCours === 'xlsx' ? 'Export…' : 'Exporter en Excel' }}
        </button>
        <button type="button" class="btn btn-outline btn-sm" (click)="exporter('docx')" [disabled]="!liste.length || exportEnCours">
          <svg class="ico ico-doc" viewBox="0 0 24 24" aria-hidden="true"><path class="feuille" d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path class="pli" d="M14 2v5h5"/><rect class="etiquette" x="1.5" y="12" width="17" height="8" rx="1.5"/><text x="10" y="18.3">DOC</text></svg>
          {{ exportEnCours === 'docx' ? 'Export…' : 'Exporter en Word' }}
        </button>
      </div>
    </div>

    <form class="card filtres" *ngIf="!aPercevoir" (ngSubmit)="charger()">
      <div><label>Recherche</label><input name="q" [(ngModel)]="q" placeholder="Nom, téléphone, référence…" /></div>
      <div><label>Du</label><input name="du" type="date" [(ngModel)]="du" /></div>
      <div><label>Au</label><input name="au" type="date" [(ngModel)]="au" /></div>
      <div>
        <label>Statut</label>
        <select name="statut" [(ngModel)]="statut">
          <option value="">Tous</option>
          <option *ngFor="let s of statuts" [value]="s[0]">{{ s[1] }}</option>
        </select>
      </div>
      <button class="btn btn-emerald">Rechercher</button>
    </form>

    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
    <section class="card">
      <div class="table-wrap">
        <table class="table">
          <tr><th>Événement</th><th>Client</th><th>Type</th><th>Statut</th><th class="right">Total</th><th class="right">Reste</th><th>Caution</th></tr>
          <tr class="click" *ngFor="let r of liste" (click)="ouvrir(r.id)">
            <td><strong>{{ r.debut | dateCourte }}</strong> {{ r.debut | heure }}<div class="muted small">{{ r.reference }}<span *ngIf="r.joursRestants !== undefined"> · J-{{ r.joursRestants }}</span></div></td>
            <td>{{ r.client.prenom }} {{ r.client.nom }}<div class="muted small">{{ r.client.telephone }}<span *ngIf="r.client.nbAnnulations >= 2" class="risque"> · ⚠ {{ r.client.nbAnnulations }} annul.</span></div></td>
            <td>{{ r.typeEvenement.nom }}<div class="muted small">{{ r.zone?.nom || 'Sans espace' }}<span *ngIf="r.creneau"> · {{ r.creneau.libelle }}</span></div></td>
            <td><span class="statut statut-{{ r.statut }}">{{ r.statut | libelle: 'statut' }}</span><div class="muted small">{{ r.canal === 'EN_LIGNE' ? 'En ligne' : 'Guichet' }}</div></td>
            <td class="right">{{ r.totalFige | fcfa }}</td>
            <td class="right strong">{{ r.statut === 'ANNULEE' ? '—' : (r.soldeRestant | fcfa) }}</td>
            <td>{{ r.caution ? (r.caution.statut | libelle: 'caution') : '' }}</td>
          </tr>
        </table>
      </div>
      <div class="empty" *ngIf="charge && !liste.length">Aucune réservation.</div>
    </section>
  `,
  styles: [`
    .filtres { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr auto; gap: 10px; align-items: end; margin-bottom: 14px; }
    @media (max-width: 900px) { .filtres { grid-template-columns: 1fr 1fr; } }
    .risque { color: var(--hdp-danger); font-weight: 700; }
    .exports { display: flex; gap: 8px; flex-wrap: wrap; align-self: center; }
    .exports .btn { display: inline-flex; align-items: center; gap: 7px; }
    .ico { width: 26px; height: 26px; flex: none; margin: -4px 0; }
    .ico .feuille { fill: #fff; stroke: #9a9094; stroke-width: 1.3; }
    .ico .pli { fill: none; stroke: #9a9094; stroke-width: 1.3; stroke-linejoin: round; }
    .ico text { fill: #fff; font: 700 5.6px/1 Arial, sans-serif; text-anchor: middle; letter-spacing: .2px; }
    .ico-pdf .etiquette { fill: #D93831; }
    .ico-xls .etiquette { fill: #1D7A45; }
    .ico-doc .etiquette { fill: #2B5BB5; }
    .btn:disabled .ico { opacity: .55; }
  `],
})
export class ReservationsPageComponent implements OnInit {
  aPercevoir = false;
  liste: ReservationListe[] = [];
  charge = false;
  erreur = '';
  q = '';
  du = '';
  au = '';
  statut = '';
  statuts = Object.entries(LIBELLE_STATUT);
  /** Filtres de la dernière recherche : l'export reprend exactement la liste affichée. */
  private filtres: { q: string; du: string; au: string; statut: string } = { q: '', du: '', au: '', statut: '' };
  exportEnCours: '' | 'pdf' | 'xlsx' | 'docx' = '';

  constructor(private readonly api: ApiService, private readonly route: ActivatedRoute, private readonly router: Router) {}

  get totalSoldes() {
    return this.liste.reduce((s, r) => s + (r.statut === 'ANNULEE' ? 0 : r.soldeRestant), 0);
  }

  ngOnInit() {
    this.aPercevoir = !!this.route.snapshot.data['aPercevoir'];
    this.charger();
  }

  charger() {
    this.erreur = '';
    this.filtres = { q: this.q, du: this.du, au: this.au, statut: this.statut };
    const obs = this.aPercevoir ? this.api.aPercevoir() : this.api.reservations(this.filtres);
    obs.subscribe({
      next: (l) => { this.liste = l; this.charge = true; },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  exporter(format: 'pdf' | 'xlsx' | 'docx') {
    this.erreur = '';
    this.exportEnCours = format;
    this.api.exporterReservations(format, this.filtres).subscribe({
      next: (b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = `reservations-${new Date().toISOString().slice(0, 10)}.${format}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
        this.exportEnCours = '';
      },
      error: (e) => { this.erreur = messageErreur(e); this.exportEnCours = ''; },
    });
  }

  ouvrir(id: string) {
    this.router.navigate(['/gestion/reservations', id]);
  }
}
