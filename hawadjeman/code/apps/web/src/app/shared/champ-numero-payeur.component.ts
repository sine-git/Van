import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

/** Numéro qui a payé par mobile money : 8 chiffres, les autres caractères sont retirés à la saisie. */
@Component({
  selector: 'app-champ-numero-payeur',
  standalone: true,
  imports: [CommonModule],
  template: `
    <label for="numero-payeur">Numéro qui a payé *</label>
    <input id="numero-payeur" type="tel" inputmode="numeric" autocomplete="off" placeholder="76123456" [value]="valeur" (input)="saisir($event)" />
    <p class="field-hint" *ngIf="valeur.length < 8">8 chiffres, sans l'indicatif<ng-container *ngIf="valeur.length"> ({{ valeur.length }} / 8)</ng-container>.</p>
  `,
})
export class ChampNumeroPayeurComponent {
  @Input() valeur = '';
  @Output() valeurChange = new EventEmitter<string>();

  saisir(e: Event) {
    const champ = e.target as HTMLInputElement;
    // Un numéro collé avec l'indicatif du Mali est accepté : on garde les 8 chiffres locaux.
    champ.value = champ.value.replace(/\D/g, '').replace(/^(00)?223(?=\d{8}$)/, '').slice(0, 8);
    this.valeur = champ.value;
    this.valeurChange.emit(this.valeur);
  }
}
