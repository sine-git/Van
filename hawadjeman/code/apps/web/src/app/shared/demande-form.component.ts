import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PIPES } from '../core/format';
import { DisponibiliteZone } from '../core/models';
import { DemandeForm } from './demande-form';

/** Saisie de la demande : type, moment, espace, date/heures, invités, décoration, options, prestataires. */
@Component({
  selector: 'app-demande-form',
  standalone: true,
  imports: [CommonModule, FormsModule, ...PIPES],
  template: `
    <div class="stack" (input)="change.emit()" (change)="change.emit()">
      <section class="card">
        <h2>{{ etape(1) }}Votre événement</h2>
        <div class="chips">
          <button type="button" class="chip" *ngFor="let t of f.cat.types" [class.on]="t.id === f.typeId" (click)="f.choisirType(t); change.emit()">
            {{ t.nom }}
          </button>
        </div>
        <p class="field-hint" *ngIf="f.type?.description">{{ f.type?.description }}</p>
        <div *ngIf="f.type?.libelleLibre" style="margin-top: 12px">
          <label>Nature de l'événement *</label>
          <input [(ngModel)]="f.libelleEvenement" maxlength="120" placeholder="Ex. : baptême, gala, conférence…" />
        </div>
        <div *ngIf="f.type?.creneaux?.length" style="margin-top: 14px">
          <label>Moment</label>
          <div class="chips">
            <button type="button" class="chip" *ngFor="let c of f.type!.creneaux" [class.on]="c.id === f.creneauId" (click)="f.choisirCreneau(c); change.emit()">
              {{ c.libelle }} <span class="muted small">{{ c.heureDebut }}–{{ c.heureFinStandard }}</span>
            </button>
          </div>
        </div>
      </section>

      <section class="card" *ngIf="f.type?.zoneObligatoire">
        <h2>{{ etape(2) }}L'espace</h2>
        <div class="zones">
          <button type="button" *ngFor="let z of f.cat.zones" class="zone" [class.on]="z.id === f.zoneId" (click)="f.zoneId = z.id; change.emit()">
            <img *ngIf="z.photos[0] as p" [src]="p.miniature" [attr.srcset]="p.srcset" sizes="240px" [alt]="p.texteAlt || z.nom" loading="lazy" />
            <div class="zone-ph" *ngIf="!z.photos.length">{{ z.nom }}</div>
            <div class="zone-txt">
              <strong>{{ z.nom }}</strong>
              <span class="muted small">Jusqu'à {{ z.capacite }} personnes</span>
              <span class="dispo" *ngIf="dispo(z.id) as d" [class.pris]="d.plagesPrises.length">
                {{ d.plagesPrises.length ? 'Occupé : ' + plages(d) : 'Libre toute la journée' }}
              </span>
            </div>
          </button>
        </div>
      </section>

      <section class="card">
        <h2>{{ etape(3) }}Date et horaires</h2>
        <div class="grid-4">
          <div><label>Date *</label><input type="date" [(ngModel)]="f.date" [min]="minDate" (change)="dateChange.emit(f.date)" /></div>
          <div><label>Début *</label><input type="time" [(ngModel)]="f.heureDebut" step="900" /></div>
          <div><label>Fin *</label><input type="time" [(ngModel)]="f.heureFin" step="900" /></div>
          <div><label>Personnes *</label><input type="number" min="1" [(ngModel)]="f.nbPersonnes" /></div>
        </div>
        <p class="field-hint">
          Ouverture à {{ f.cat.regles.heureOuverture }}. Une fin après minuit est comptée le lendemain. Chaque heure entamée au-delà de la fin prévue
          coûte {{ f.cat.regles.heureSupPrix | fcfa }}.
        </p>
      </section>

      <section class="card">
        <h2>{{ etape(4) }}Décoration et options</h2>
        <label>Formule de décoration</label>
        <div class="chips">
          <button type="button" class="chip" [class.on]="!f.formuleDecoId" (click)="f.formuleDecoId = ''; change.emit()">Sans décoration</button>
          <button type="button" class="chip" *ngFor="let d of f.cat.formules" [class.on]="d.id === f.formuleDecoId" (click)="f.formuleDecoId = d.id; change.emit()">
            {{ d.nom }} · {{ d.prixParPersonne | fcfa }}/pers.
          </button>
        </div>
        <div *ngIf="f.options.length" style="margin-top: 14px" class="stack">
          <label style="margin: 0">Options</label>
          <label class="check" *ngFor="let o of f.options">
            <input type="checkbox" [checked]="f.optionIds.includes(o.id)" (change)="f.basculerOption(o.id)" />
            <span>{{ o.nom }} <span class="muted small">— {{ o.surDevis ? 'sur devis' : (o.prix | fcfa) + (o.unite === 'PAR_PERSONNE' ? ' / pers.' : '') }}</span></span>
          </label>
        </div>

        <div style="margin-top: 16px" class="stack">
          <label style="margin: 0">Prestataires externes</label>
          <label class="check"><input type="checkbox" [(ngModel)]="f.traiteurExterne" /> Je viens avec mon propre traiteur</label>
          <label class="check"><input type="checkbox" [(ngModel)]="f.decorateurExterne" /> Je viens avec mon propre décorateur</label>
          <ng-container *ngFor="let p of f.listePrestataires()">
            <div class="grid-2">
              <div><label>{{ p.type === 'TRAITEUR' ? 'Traiteur' : 'Décorateur' }} — nom *</label><input [(ngModel)]="p.nom" maxlength="120" /></div>
              <div><label>Téléphone *</label><input [(ngModel)]="p.telephone" maxlength="30" inputmode="tel" /></div>
            </div>
          </ng-container>
          <div class="alert alert-warn" *ngIf="f.prestatairesExternes" style="margin: 0">
            Une caution de <strong>{{ f.cat.regles.cautionMontant | fcfa }}</strong> est demandée, restituée après l'événement si tout est en ordre.
            <label class="check" style="margin-top: 8px">
              <input type="checkbox" [ngModel]="tousEngages()" (ngModelChange)="engager($event)" />
              Les prestataires porteront la tenue HAWA DJEMAN et ne feront aucune publicité sur place.
            </label>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .zones { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
    .zone { text-align: left; border: 2px solid var(--hdp-border); border-radius: 12px; overflow: hidden; background: #fff; padding: 0; cursor: pointer; font: inherit; color: inherit; }
    .zone.on { border-color: var(--hdp-gold); box-shadow: 0 0 0 3px rgba(197,165,90,.25); }
    .zone img, .zone-ph { width: 100%; height: 120px; object-fit: cover; display: block; }
    .zone-ph { background: linear-gradient(135deg, #04241e, #245c43); color: var(--hdp-gold); display: grid; place-items: center; font-family: var(--font-display); font-weight: 700; }
    .zone-txt { padding: 10px 12px; display: grid; gap: 3px; }
    .dispo { font-size: 12px; font-weight: 600; color: var(--hdp-success); }
    .dispo.pris { color: #8c5a00; }
  `],
})
export class DemandeFormComponent {
  @Input({ required: true }) f!: DemandeForm;
  @Input() disponibilites: DisponibiliteZone[] = [];
  @Input() numeroter = true;
  @Output() change = new EventEmitter<void>();
  @Output() dateChange = new EventEmitter<string>();
  minDate = new Date().toISOString().slice(0, 10);

  etape(n: number) {
    if (!this.numeroter) return '';
    const ordre = this.f.type?.zoneObligatoire ? n : n > 2 ? n - 1 : n;
    return `${ordre}. `;
  }

  dispo(zoneId: string) {
    return this.disponibilites.find((d) => d.zoneId === zoneId);
  }

  plages(d: DisponibiliteZone) {
    const h = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Abidjan' }).replace(':', 'h');
    return d.plagesPrises.map((p) => `${h(p.debut)}–${h(p.fin)}`).join(', ');
  }

  tousEngages() {
    return this.f.listePrestataires().every((p) => p.engagementAccepte);
  }

  engager(v: boolean) {
    this.f.prestataires.TRAITEUR.engagementAccepte = v;
    this.f.prestataires.DECORATEUR.engagementAccepte = v;
    this.change.emit();
  }
}
