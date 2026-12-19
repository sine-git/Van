import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService, messageErreur } from '../../../core/api.service';
import { PIPES } from '../../../core/format';

/** Historique des sessions de caisse (écarts) et journal des actions sensibles. */
@Component({
  selector: 'app-caisses-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ...PIPES],
  template: `
    <div class="page-head"><div><h1>Caisses &amp; journal</h1></div></div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
    <section class="card" style="margin-bottom: 14px">
      <h3>Sessions de caisse</h3>
      <div class="table-wrap"><table class="table">
        <tr><th>Caissière</th><th>Ouverture</th><th>Fermeture</th><th>Statut</th><th class="right">Fond</th><th class="right">Espèces attendues</th><th class="right">Comptées</th><th class="right">Écart</th><th></th></tr>
        <tr *ngFor="let s of sessions">
          <td>{{ s.caissiere.nom }}</td>
          <td>{{ s.ouverteLe | dateCourte }} {{ s.ouverteLe | heure }}</td>
          <td>{{ s.fermeeLe ? ((s.fermeeLe | dateCourte) + ' ' + (s.fermeeLe | heure)) : '—' }}</td>
          <td>{{ s.statut === 'OUVERTE' ? 'Ouverte' : s.statut === 'FERMEE_AUTO' ? 'Fermée automatiquement' : 'Fermée' }}</td>
          <td class="right">{{ s.fondInitial | fcfa }}</td>
          <td class="right">{{ s.especesTheoriques | fcfa }}</td>
          <td class="right">{{ s.especesComptees | fcfa }}</td>
          <td class="right" [class.ecart]="s.ecart">{{ s.ecart | fcfa }}</td>
          <td><a [routerLink]="['/gestion/caisse', s.id]">Détail</a></td>
        </tr>
      </table></div>
    </section>
    <section class="card">
      <h3>Journal des actions</h3>
      <div class="table-wrap"><table class="table">
        <tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Objet</th><th>Détail</th></tr>
        <tr *ngFor="let j of journal">
          <td>{{ j.date | dateCourte }} {{ j.date | heure }}</td>
          <td>{{ j.utilisateur?.nom || 'Système' }}</td>
          <td>{{ j.action }}</td>
          <td>{{ j.entite }}</td>
          <td class="small muted detail">{{ resume(j.apres) }}</td>
        </tr>
      </table></div>
    </section>
  `,
  styles: [`.ecart { color: var(--hdp-danger); font-weight: 700; } .detail { max-width: 380px; word-break: break-word; }`],
})
export class CaissesPageComponent implements OnInit {
  sessions: any[] = [];
  journal: any[] = [];
  erreur = '';

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.api.sessionsCaisse().subscribe({ next: (s) => (this.sessions = s), error: (e) => (this.erreur = messageErreur(e)) });
    this.api.journal().subscribe({ next: (j) => (this.journal = j), error: (e) => (this.erreur = messageErreur(e)) });
  }

  resume(v: unknown) {
    if (v === null || v === undefined) return '';
    const s = JSON.stringify(v);
    return s.length > 160 ? s.slice(0, 160) + '…' : s;
  }
}
