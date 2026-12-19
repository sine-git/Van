import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { PIPES } from '../core/format';
import { Devis } from '../core/models';

/** Récapitulatif chiffré, recalculé par l'API à chaque modification. */
@Component({
  selector: 'app-devis-panel',
  standalone: true,
  imports: [CommonModule, ...PIPES],
  template: `
    <div class="card devis">
      <h3>Votre devis</h3>
      <div class="muted small" *ngIf="!devis && !erreur && !chargement">{{ manque || 'Complétez le formulaire pour voir le prix.' }}</div>
      <div class="muted small" *ngIf="chargement">Calcul en cours…</div>
      <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
      <ng-container *ngIf="devis && !erreur">
        <div class="alert" [class.alert-ok]="devis.disponible" [class.alert-error]="!devis.disponible">
          <ng-container *ngIf="devis.disponible">✓ Disponible le {{ devis.debut | dateLongue }}, {{ devis.debut | heure }} → {{ devis.fin | heure }}</ng-container>
          <ng-container *ngIf="!devis.disponible">
            Indisponible :
            <div *ngFor="let c of devis.conflits" class="small">• {{ c.libelle }} ({{ c.debut | heure }}–{{ c.fin | heure }})</div>
          </ng-container>
        </div>
        <table class="lignes">
          <tr *ngFor="let l of devis.lignes">
            <td>{{ l.libelle }}<span class="muted small" *ngIf="l.quantite > 1"> × {{ l.quantite }}</span></td>
            <td class="right">{{ l.montant | fcfa }}</td>
          </tr>
        </table>
        <div class="totaux">
          <div class="grand"><span>Total</span><span>{{ devis.total | fcfa }}</span></div>
          <div *ngIf="montrerAcompte"><span>Acompte minimum</span><span>{{ devis.acompteMinimum | fcfa }}</span></div>
          <div *ngIf="devis.caution"><span>Caution (hors total)</span><span>{{ devis.caution | fcfa }}</span></div>
        </div>
        <p class="muted small" *ngIf="devis.heuresSup">Dont {{ devis.heuresSup }} heure(s) supplémentaire(s) après {{ devis.finStandard | heure }}.</p>
        <p class="muted small" *ngIf="devis.finBlocage">Espace réservé jusqu'à {{ devis.finBlocage | heure }} (rangement inclus).</p>
      </ng-container>
      <ng-content></ng-content>
    </div>
  `,
  styles: [`
    .devis { position: sticky; top: 90px; }
    .lignes { width: 100%; border-collapse: collapse; font-size: 13.5px; margin-bottom: 10px; }
    .lignes td { padding: 6px 0; border-bottom: 1px dashed #e4e8e6; }
  `],
})
export class DevisPanelComponent {
  @Input() devis: Devis | null = null;
  @Input() erreur = '';
  @Input() manque: string | null = null;
  @Input() chargement = false;
  @Input() montrerAcompte = false;
}
