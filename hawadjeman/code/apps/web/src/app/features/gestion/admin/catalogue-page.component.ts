import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, messageErreur } from '../../../core/api.service';
import { jourIso, PIPES } from '../../../core/format';
import { Catalogue, Tarif, UniteTarif } from '../../../core/models';

type Onglet = 'zones' | 'types' | 'tarifs' | 'formules' | 'options';

/** Espaces, types d'événements et moments, tarifs datés, formules de décoration, options. */
@Component({
  selector: 'app-catalogue-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ...PIPES],
  template: `
    <div class="page-head"><div><h1>Espaces, prix &amp; options</h1><p>Les changements de prix ne touchent jamais les réservations déjà faites.</p></div></div>
    <div class="chips" style="margin-bottom: 14px">
      <button class="chip" *ngFor="let o of onglets" [class.on]="onglet === o[0]" (click)="onglet = o[0]">{{ o[1] }}</button>
    </div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
    <div class="alert alert-ok" *ngIf="message">{{ message }}</div>

    <ng-container *ngIf="cat">
      <!-- ESPACES -->
      <section class="card" *ngIf="onglet === 'zones'">
        <div class="table-wrap"><table class="table">
          <tr><th>Code</th><th>Nom</th><th>Description</th><th>Capacité</th><th title="Réserver cet espace bloque tous les autres">Tout le site</th><th>Ordre</th><th>Actif</th><th></th></tr>
          <tr *ngFor="let z of zones">
            <td><input [(ngModel)]="z.code" [disabled]="!!z.id" class="code" /></td>
            <td><input [(ngModel)]="z.nom" /></td>
            <td><input [(ngModel)]="z.description" /></td>
            <td><input type="number" [(ngModel)]="z.capacite" class="num" /></td>
            <td><input type="checkbox" [(ngModel)]="z.toutLeSite" class="cb" /></td>
            <td><input type="number" [(ngModel)]="z.ordre" class="num" /></td>
            <td><input type="checkbox" [(ngModel)]="z.actif" class="cb" /></td>
            <td><button class="btn btn-emerald btn-sm" (click)="sauver('zones', z, ['code', 'nom', 'description', 'capacite', 'toutLeSite', 'ordre', 'actif'])">{{ z.id ? 'Enregistrer' : 'Ajouter' }}</button></td>
          </tr>
        </table></div>
      </section>

      <!-- TYPES & MOMENTS -->
      <ng-container *ngIf="onglet === 'types'">
        <section class="card" style="margin-bottom: 14px">
          <h3>Types d'événements</h3>
          <div class="table-wrap"><table class="table">
            <tr><th>Code</th><th>Nom</th><th>Description</th><th title="Doit choisir un espace">Espace requis</th><th title="Occupe l'espace (sinon : plusieurs en même temps)">Bloque l'espace</th><th title="Le client précise la nature">Libellé libre</th><th>Ordre</th><th>Actif</th><th></th></tr>
            <tr *ngFor="let t of types">
              <td><input [(ngModel)]="t.code" [disabled]="!!t.id" class="code" /></td>
              <td><input [(ngModel)]="t.nom" /></td>
              <td><input [(ngModel)]="t.description" /></td>
              <td><input type="checkbox" [(ngModel)]="t.zoneObligatoire" class="cb" /></td>
              <td><input type="checkbox" [(ngModel)]="t.bloqueZone" class="cb" /></td>
              <td><input type="checkbox" [(ngModel)]="t.libelleLibre" class="cb" /></td>
              <td><input type="number" [(ngModel)]="t.ordre" class="num" /></td>
              <td><input type="checkbox" [(ngModel)]="t.actif" class="cb" /></td>
              <td><button class="btn btn-emerald btn-sm" (click)="sauver('types', t, ['code', 'nom', 'description', 'zoneObligatoire', 'bloqueZone', 'libelleLibre', 'ordre', 'actif'])">{{ t.id ? 'Enregistrer' : 'Ajouter' }}</button></td>
            </tr>
          </table></div>
        </section>
        <section class="card">
          <h3>Moments (créneaux)</h3>
          <p class="muted small">Un moment fixe les horaires standard ; au-delà de la fin standard, les heures supplémentaires sont facturées.</p>
          <div class="table-wrap"><table class="table">
            <tr><th>Type</th><th>Code</th><th>Libellé</th><th>Début</th><th>Fin standard</th><th>Ordre</th><th>Actif</th><th></th></tr>
            <tr *ngFor="let c of creneaux">
              <td><select [(ngModel)]="c.typeEvenementId" [disabled]="!!c.id"><option *ngFor="let t of cat.types" [value]="t.id">{{ t.nom }}</option></select></td>
              <td><input [(ngModel)]="c.code" [disabled]="!!c.id" class="code" /></td>
              <td><input [(ngModel)]="c.libelle" /></td>
              <td><input type="time" [(ngModel)]="c.heureDebut" /></td>
              <td><input type="time" [(ngModel)]="c.heureFinStandard" /></td>
              <td><input type="number" [(ngModel)]="c.ordre" class="num" /></td>
              <td><input type="checkbox" [(ngModel)]="c.actif" class="cb" /></td>
              <td><button class="btn btn-emerald btn-sm" (click)="sauver('creneaux', c, ['typeEvenementId', 'code', 'libelle', 'heureDebut', 'heureFinStandard', 'ordre', 'actif'])">{{ c.id ? 'Enregistrer' : 'Ajouter' }}</button></td>
            </tr>
          </table></div>
        </section>
      </ng-container>

      <!-- TARIFS -->
      <ng-container *ngIf="onglet === 'tarifs'">
        <section class="card" style="margin-bottom: 14px">
          <h3>Nouveau prix de location</h3>
          <p class="muted small">Le prix le plus précis s'applique (type + espace + moment, puis type + espace, puis type seul). Le nouveau prix remplace l'ancien à partir de sa date d'effet. Pour un forfait minimum (ex. 750 000 FCFA jusqu'à 100 personnes), indiquez les personnes incluses et le prix de chaque personne en plus.</p>
          <div class="grid-4">
            <div><label>Type *</label><select [(ngModel)]="nt.typeEvenementId" (change)="nt.creneauId = ''"><option *ngFor="let t of cat.types" [value]="t.id">{{ t.nom }}</option></select></div>
            <div><label>Espace</label><select [(ngModel)]="nt.zoneId"><option value="">Tous</option><option *ngFor="let z of cat.zones" [value]="z.id">{{ z.nom }}</option></select></div>
            <div><label>Moment</label><select [(ngModel)]="nt.creneauId"><option value="">Tous</option><option *ngFor="let c of creneauxDe(nt.typeEvenementId)" [value]="c.id">{{ c.libelle }}</option></select></div>
            <div><label>Unité</label><select [(ngModel)]="nt.unite"><option value="FORFAIT">Forfait</option><option value="HEURE">Par heure</option><option value="PAR_PERSONNE">Par personne</option></select></div>
            <div><label>Montant (FCFA) *</label><input type="number" min="0" [(ngModel)]="nt.montant" /></div>
            <ng-container *ngIf="nt.unite === 'FORFAIT'">
              <div><label>Personnes incluses</label><input type="number" min="1" [(ngModel)]="nt.personnesIncluses" placeholder="Sans limite" /></div>
              <div><label>Prix par personne en plus</label><input type="number" min="0" [(ngModel)]="nt.prixPersonneSup" [disabled]="!nt.personnesIncluses" /></div>
            </ng-container>
            <div><label>À partir du</label><input type="date" [(ngModel)]="nt.valideDu" /></div>
            <div style="align-self: end"><button class="btn btn-gold" (click)="ajouterTarif()" [disabled]="!nt.typeEvenementId || nt.montant === null">Enregistrer le prix</button></div>
          </div>
        </section>
        <section class="card">
          <h3>Prix en vigueur et historique</h3>
          <div class="table-wrap"><table class="table">
            <tr><th>Type</th><th>Espace</th><th>Moment</th><th class="right">Montant</th><th>Unité</th><th>Du</th><th>Au</th></tr>
            <tr *ngFor="let t of tarifs" [class.muted]="t.valideAu">
              <td>{{ nomType(t.typeEvenementId) }}</td><td>{{ nomZone(t.zoneId) }}</td><td>{{ nomCreneau(t.creneauId) }}</td>
              <td class="right">{{ t.montant | fcfa }}</td>
              <td>{{ unites[t.unite] }}<span *ngIf="t.personnesIncluses" class="muted small"><br />jusqu'à {{ t.personnesIncluses }} pers., puis {{ (t.prixPersonneSup ?? 0) | fcfa }}/pers.</span></td>
              <td>{{ t.valideDu | dateCourte }}</td><td>{{ t.valideAu ? (t.valideAu | dateCourte) : 'en vigueur' }}</td>
            </tr>
          </table></div>
        </section>
      </ng-container>

      <!-- FORMULES -->
      <section class="card" *ngIf="onglet === 'formules'">
        <div class="table-wrap"><table class="table">
          <tr><th>Code</th><th>Nom</th><th>Description</th><th>Prix / personne</th><th>Ordre</th><th>Actif</th><th></th></tr>
          <tr *ngFor="let d of formules">
            <td><input [(ngModel)]="d.code" [disabled]="!!d.id" class="code" /></td>
            <td><input [(ngModel)]="d.nom" /></td>
            <td><input [(ngModel)]="d.description" /></td>
            <td><input type="number" [(ngModel)]="d.prixParPersonne" class="num" /></td>
            <td><input type="number" [(ngModel)]="d.ordre" class="num" /></td>
            <td><input type="checkbox" [(ngModel)]="d.actif" class="cb" /></td>
            <td><button class="btn btn-emerald btn-sm" (click)="sauver('formules', d, ['code', 'nom', 'description', 'prixParPersonne', 'ordre', 'actif'])">{{ d.id ? 'Enregistrer' : 'Ajouter' }}</button></td>
          </tr>
        </table></div>
      </section>

      <!-- OPTIONS -->
      <section class="card" *ngIf="onglet === 'options'">
        <div class="table-wrap"><table class="table">
          <tr><th>Code</th><th>Nom</th><th>Prix</th><th>Unité</th><th>Sur devis</th><th>Proposée pour</th><th>Actif</th><th></th></tr>
          <tr *ngFor="let o of options">
            <td><input [(ngModel)]="o.code" [disabled]="!!o.id" class="code" /></td>
            <td><input [(ngModel)]="o.nom" /></td>
            <td><input type="number" [(ngModel)]="o.prix" class="num" /></td>
            <td><select [(ngModel)]="o.unite"><option value="FORFAIT">Forfait</option><option value="PAR_PERSONNE">Par pers.</option><option value="HEURE">Par heure</option></select></td>
            <td><input type="checkbox" [(ngModel)]="o.surDevis" class="cb" /></td>
            <td class="types">
              <label class="check small" *ngFor="let t of cat.types"><input type="checkbox" [checked]="o.typeIds.includes(t.id)" (change)="basculer(o.typeIds, t.id)" /> {{ t.nom }}</label>
            </td>
            <td><input type="checkbox" [(ngModel)]="o.actif" class="cb" /></td>
            <td><button class="btn btn-emerald btn-sm" (click)="sauver('options', o, ['code', 'nom', 'prix', 'unite', 'surDevis', 'typeIds', 'actif'])">{{ o.id ? 'Enregistrer' : 'Ajouter' }}</button></td>
          </tr>
        </table></div>
      </section>
    </ng-container>
  `,
  styles: [`
    .table td input:not(.cb), .table td select { min-width: 110px; padding: 7px 9px; }
    .code { max-width: 120px; text-transform: uppercase; }
    .num { max-width: 110px; }
    .cb { width: auto; }
    .types { min-width: 170px; }
    .types .check { margin: 0 0 3px; }
  `],
})
export class CataloguePageComponent implements OnInit {
  cat: Catalogue | null = null;
  onglet: Onglet = 'zones';
  onglets: [Onglet, string][] = [['zones', 'Espaces'], ['types', 'Types & moments'], ['tarifs', 'Prix de location'], ['formules', 'Décoration'], ['options', 'Options']];
  unites: Record<UniteTarif, string> = { FORFAIT: 'Forfait', HEURE: 'Par heure', PAR_PERSONNE: 'Par personne' };
  zones: any[] = [];
  types: any[] = [];
  creneaux: any[] = [];
  formules: any[] = [];
  options: any[] = [];
  tarifs: Tarif[] = [];
  nt: any = {};
  erreur = '';
  message = '';

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.charger();
  }

  charger() {
    this.api.catalogueAdmin().subscribe({
      next: (c) => {
        this.cat = c;
        const copie = <T>(l: T[]) => l.map((x) => ({ ...x }));
        this.zones = [...copie(c.zones), { code: '', nom: '', description: '', capacite: 100, toutLeSite: false, ordre: c.zones.length + 1, actif: true }];
        this.types = [...copie(c.types), { code: '', nom: '', description: '', zoneObligatoire: true, bloqueZone: true, libelleLibre: false, ordre: c.types.length + 1, actif: true }];
        this.creneaux = [...c.types.flatMap((t) => copie(t.creneaux)), { typeEvenementId: c.types[0]?.id, code: '', libelle: '', heureDebut: '09:00', heureFinStandard: '15:00', ordre: 1, actif: true }];
        this.formules = [...copie(c.formules), { code: '', nom: '', description: '', prixParPersonne: 0, ordre: c.formules.length + 1, actif: true }];
        this.options = [...c.options.map((o) => ({ ...o, typeIds: [...o.typeIds] })), { code: '', nom: '', prix: 0, unite: 'FORFAIT', surDevis: false, typeIds: [], actif: true }];
        this.tarifs = [...(c.tarifs ?? [])].sort((a, b) => Number(!!a.valideAu) - Number(!!b.valideAu) || this.nomType(a.typeEvenementId).localeCompare(this.nomType(b.typeEvenementId)));
        this.nt = { typeEvenementId: c.types[0]?.id ?? '', zoneId: '', creneauId: '', unite: 'FORFAIT', montant: null, personnesIncluses: null, prixPersonneSup: null, valideDu: jourIso() };
      },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  sauver(ressource: 'zones' | 'types' | 'creneaux' | 'formules' | 'options', objet: any, champs: string[]) {
    this.erreur = '';
    this.message = '';
    const corps: any = {};
    for (const c of champs) {
      if (objet.id && (c === 'code' || c === 'typeEvenementId')) continue;
      let v = objet[c];
      if (c === 'code' && typeof v === 'string') v = v.trim().toUpperCase();
      corps[c] = typeof v === 'string' && c !== 'code' ? v.trim() : v;
    }
    this.api.enregistrer(ressource, corps, objet.id).subscribe({
      next: () => { this.message = 'Enregistré.'; this.charger(); },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  ajouterTarif() {
    const t = this.nt;
    this.api.nouveauTarif({
      typeEvenementId: t.typeEvenementId,
      zoneId: t.zoneId || null,
      creneauId: t.creneauId || null,
      unite: t.unite,
      montant: Number(t.montant),
      ...(t.unite === 'FORFAIT' && Number(t.personnesIncluses) > 0
        ? { personnesIncluses: Number(t.personnesIncluses), prixPersonneSup: Number(t.prixPersonneSup) || 0 }
        : {}),
      valideDu: t.valideDu || undefined,
    }).subscribe({
      next: () => { this.message = 'Nouveau prix enregistré.'; this.charger(); },
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  basculer(liste: string[], id: string) {
    const i = liste.indexOf(id);
    if (i >= 0) liste.splice(i, 1);
    else liste.push(id);
  }

  creneauxDe(typeId: string) {
    return this.cat?.types.find((t) => t.id === typeId)?.creneaux ?? [];
  }
  nomType(id: string) {
    return this.cat?.types.find((t) => t.id === id)?.nom ?? '—';
  }
  nomZone(id: string | null) {
    return id ? this.cat?.zones.find((z) => z.id === id)?.nom ?? '—' : 'Tous';
  }
  nomCreneau(id: string | null) {
    return id ? this.cat?.types.flatMap((t) => t.creneaux).find((c) => c.id === id)?.libelle ?? '—' : 'Tous';
  }
}
