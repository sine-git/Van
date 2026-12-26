import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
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
        <h2 class="etape"><span class="n" *ngIf="numeroter">{{ etape(1) }}</span>Votre événement</h2>
        <div class="chips">
          <button type="button" class="chip" *ngFor="let t of f.cat.types" [class.on]="t.id === f.typeId" (click)="f.choisirType(t); change.emit(); apresChoix()">
            {{ t.nom }}
          </button>
        </div>
        <p class="field-hint" *ngIf="f.type?.description">{{ f.type?.description }}</p>
        <div *ngIf="f.type?.libelleLibre" style="margin-top: 12px">
          <label>Nature de l'événement *</label>
          <input [(ngModel)]="f.libelleEvenement" (blur)="apresChoix()" maxlength="120" placeholder="Ex. : baptême, gala, conférence…" />
        </div>
        <div *ngIf="f.type?.creneaux?.length" style="margin-top: 14px">
          <label>Moment</label>
          <div class="chips">
            <button type="button" class="chip" *ngFor="let c of f.type!.creneaux" [class.on]="c.id === f.creneauId" (click)="f.choisirCreneau(c); change.emit(); apresChoix()">
              {{ c.libelle }} <span class="muted small">{{ c.heureDebut }}–{{ c.heureFinStandard }}</span>
            </button>
          </div>
        </div>
      </section>

      <section class="card" *ngIf="f.type?.zoneObligatoire">
        <h2 class="etape"><span class="n" *ngIf="numeroter">{{ etape(2) }}</span>L'espace</h2>
        <div class="zones">
          <button type="button" *ngFor="let z of f.cat.zones" class="zone" [class.complet]="z.toutLeSite" [class.on]="z.id === f.zoneId" (click)="f.zoneId = z.id; zoneChoisie = true; change.emit(); apresChoix()">
            <div class="mosaique" *ngIf="z.toutLeSite && !z.photos.length; else photoZone">
              <ng-container *ngFor="let autre of zonesSimples()">
                <img *ngIf="autre.photos[0] as p" [src]="p.miniature" [attr.srcset]="p.srcset" sizes="240px" [alt]="p.texteAlt || autre.nom" loading="lazy" />
              </ng-container>
            </div>
            <ng-template #photoZone>
              <img *ngIf="z.photos[0] as p" [src]="p.miniature" [attr.srcset]="p.srcset" sizes="240px" [alt]="p.texteAlt || z.nom" loading="lazy" />
              <div class="zone-ph" *ngIf="!z.photos.length">{{ z.nom }}</div>
            </ng-template>
            <div class="zone-txt">
              <span class="badge-complet" *ngIf="z.toutLeSite">Privatisation complète</span>
              <strong>{{ z.nom }}</strong>
              <span class="muted small" *ngIf="z.toutLeSite">{{ nomsZonesSimples() }}, rien que pour vous</span>
              <span class="muted small">Jusqu'à {{ z.capacite }} personnes</span>
              <span class="dispo" *ngIf="dispo(z.id) as d" [class.pris]="d.plagesPrises.length">
                {{ d.plagesPrises.length ? 'Occupé : ' + plages(d) : 'Libre toute la journée' }}
              </span>
            </div>
          </button>
        </div>
      </section>

      <section class="card date-horaires" #dateHoraires>
        <h2 class="etape"><span class="n" *ngIf="numeroter">{{ etape(3) }}</span>Date et horaires</h2>
        <div class="grid-4">
          <div><label>Date *</label><input type="date" [(ngModel)]="f.date" [min]="minDate" (change)="dateChange.emit(f.date)" /></div>
          <div><label>Début *</label><input type="time" [(ngModel)]="f.heureDebut" step="900" /></div>
          <div><label>Fin *</label><input type="time" [(ngModel)]="f.heureFin" step="900" /></div>
          <div><label>Personnes *</label><input type="number" min="1" [(ngModel)]="f.nbPersonnes" /></div>
        </div>
        <div class="regles" role="note">
          <strong class="regles-titre">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            À savoir sur les horaires
          </strong>
          <ul>
            <li>Ouverture à <b>{{ f.cat.regles.heureOuverture }}</b>.</li>
            <li>Une fin après minuit est comptée <b>le lendemain</b>.</li>
            <li>Chaque heure entamée au-delà de la fin prévue coûte <b class="prix">{{ f.cat.regles.heureSupPrix | fcfa }}</b>.</li>
          </ul>
        </div>
      </section>

      <section class="card">
        <h2 class="etape"><span class="n" *ngIf="numeroter">{{ etape(4) }}</span>Décoration et options</h2>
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
    .date-horaires { scroll-margin-top: calc(var(--header-h, 80px) + 20px); }
    .zones { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; }
    .zone {
      position: relative;
      text-align: left;
      border: 1px solid var(--hdp-border-strong);
      border-radius: var(--r-sm);
      overflow: hidden;
      background: #fff;
      padding: 0;
      cursor: pointer;
      font: inherit;
      color: inherit;
      transition: transform .3s var(--ease), box-shadow .3s var(--ease), border-color .3s var(--ease);
    }
    .zone:hover { transform: translateY(-2px); box-shadow: var(--sh-2); }
    .zone.on { border-color: var(--hdp-gold); box-shadow: 0 0 0 1px var(--hdp-gold), var(--sh-2); }
    .zone.on::after {
      content: "";
      position: absolute;
      top: 14px;
      right: 14px;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      background: var(--hdp-gold-grad) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23082823' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 12 4 4 8-8'/%3E%3C/svg%3E") center / 14px no-repeat;
      box-shadow: 0 4px 12px rgba(0,0,0,.25);
      animation: coche .35s var(--ease) both;
    }
    @keyframes coche { from { transform: scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }
    .zone img, .zone-ph { width: 100%; height: 130px; object-fit: cover; display: block; border-radius: 0; }
    .zone-ph { background: radial-gradient(circle at 30% 20%, #245540, #082823 75%); color: #ece1c1; display: grid; place-items: center; font-family: var(--font-display); font-weight: 600; font-size: 1.05rem; }
    .zone-txt { padding: 14px 14px 14px; display: grid; gap: 3px; }
    .zone.complet { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 3fr) minmax(220px, 2fr); }
    .zone.complet .zone-txt { align-content: center; padding: 18px 22px; }
    .zone.complet .zone-txt strong { font-size: 1.25rem; }
    .mosaique { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 2px; background: var(--hdp-emerald); min-height: 130px; }
    .mosaique img { height: 100%; min-height: 130px; }
    .badge-complet { justify-self: start; font-size: 10px; letter-spacing: .2em; text-transform: uppercase; color: var(--hdp-gold-dark); border: 1px solid var(--hdp-filet); padding: 3px 8px; border-radius: 2px; margin-bottom: 4px; }
    @media (max-width: 600px) { .zone.complet { grid-template-columns: 1fr; } }
    .zone-txt strong { font-family: var(--font-titre); font-size: 1.05rem; font-weight: 500; letter-spacing: .04em; color: var(--hdp-emerald); }
    .regles {
      margin-top: 18px;
      padding: 16px 20px;
      border: 1px solid var(--hdp-gold);
      border-left-width: 3px;
      border-radius: var(--r-sm);
      background: #faf5e8;
      color: var(--hdp-emerald);
      font-size: 15.5px;
      line-height: 1.55;
    }
    .regles-titre { display: flex; align-items: center; gap: 9px; font-size: 15.5px; font-weight: 600; }
    .regles-titre svg { width: 21px; height: 21px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .regles ul { margin: 8px 0 0; padding-left: 20px; display: grid; gap: 4px; font-weight: 500; }
    .regles li::marker { color: var(--hdp-gold); }
    .regles b { font-weight: 600; }
    .regles .prix { white-space: nowrap; }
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
  @ViewChild('dateHoraires') dateHoraires?: ElementRef<HTMLElement>;
  minDate = new Date().toISOString().slice(0, 10);
  /** Vrai dès que l'utilisateur a cliqué un espace : la présélection automatique ne compte pas. */
  zoneChoisie = false;

  /**
   * Quand les blocs « Votre événement » et « L'espace » sont remplis par l'utilisateur,
   * fait défiler jusqu'au bloc « Date et horaires ».
   */
  apresChoix() {
    const t = this.f.type;
    if (!t) return;
    if (t.libelleLibre && !this.f.libelleEvenement?.trim()) return;
    if (t.creneaux?.length && !this.f.creneauId) return;
    if (t.zoneObligatoire && (!this.f.zoneId || !this.zoneChoisie)) return;
    // Laisse Angular afficher les changements (bloc espace masqué, numéros…) avant de mesurer.
    setTimeout(() => {
      const el = this.dateHoraires?.nativeElement;
      if (!el) return;
      const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
    }, 50);
  }

  etape(n: number) {
    if (!this.numeroter) return '';
    const ordre = this.f.type?.zoneObligatoire ? n : n > 2 ? n - 1 : n;
    return `${ordre}`;
  }

  /** Salle, jardin, piscine : les zones que « Tout l'espace » regroupe. */
  zonesSimples() {
    return this.f.cat.zones.filter((z) => !z.toutLeSite);
  }
  nomsZonesSimples() {
    const noms = this.zonesSimples().map((z) => z.nom);
    return noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}` : noms.join('');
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
