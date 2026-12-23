import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, messageErreur } from '../../../core/api.service';
import { jourIso, PIPES } from '../../../core/format';
import { Catalogue } from '../../../core/models';

const LIBELLES: Record<string, [string, string]> = {
  HEURE_SUP_PRIX: ['Prix d’une heure supplémentaire (FCFA)', 'Chaque heure entamée après la fin prévue.'],
  BATTEMENT_HEURES: ['Battement entre deux événements (heures)', 'Temps de rangement bloqué après chaque événement.'],
  HEURE_OUVERTURE: ['Heure d’ouverture', 'Aucun événement ne peut commencer avant.'],
  HEURE_LIMITE_JOUR: ['Fin standard sans moment', 'Fin standard quand le type n’a pas de moment (heures sup au-delà).'],
  CAUTION_MONTANT: ['Caution prestataires externes (FCFA)', 'Demandée si le client vient avec son traiteur ou décorateur.'],
  ACOMPTE_POURCENTAGE: ['Acompte minimum au guichet (%)', 'En ligne, le paiement est toujours intégral.'],
  BLOCAGE_EN_LIGNE_MINUTES: ['Délai de paiement mobile money (minutes)', 'Créneau retenu pendant le paiement.'],
  BLOCAGE_VIREMENT_HEURES: ['Délai de virement (heures)', 'Créneau retenu en attendant le virement.'],
  SEUIL_ANNULATIONS_ALERTE: ['Seuil d’alerte annulations', 'Client signalé au guichet à partir de ce nombre.'],
  EXIGER_TOTAL_CLIENT_A_RISQUE: ['Paiement intégral pour les clients signalés', 'true ou false.'],
  RAPPELS_SOLDE_JOURS: ['Rappels de solde (jours avant)', 'Liste séparée par des virgules, ex. 7,3,1.'],
  NOM_ETABLISSEMENT: ['Nom de l’établissement', 'Sur les factures et reçus.'],
  ADRESSE_ETABLISSEMENT: ['Adresse', 'Sur les factures et reçus.'],
  TELEPHONE_ETABLISSEMENT: ['Téléphone', 'Sur les factures et reçus.'],
  EMAIL_ETABLISSEMENT: ['E-mail', 'Sur les factures.'],
  RCCM_ETABLISSEMENT: ['RCCM / NIF', 'Sur les factures.'],
  COORDONNEES_VIREMENT: ['Coordonnées bancaires', 'Affichées au client qui choisit le virement.'],
};

/** Règles de gestion modifiables, fermetures exceptionnelles, conditions générales. */
@Component({
  selector: 'app-parametres-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ...PIPES],
  template: `
    <div class="page-head"><div><h1>Règles &amp; fermetures</h1></div></div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
    <div class="alert alert-ok" *ngIf="message">{{ message }}</div>

    <section class="card" style="margin-bottom: 14px">
      <h3>Règles de gestion</h3>
      <div class="grid-2">
        <div *ngFor="let p of parametres">
          <label>{{ libelle(p.cle)[0] }}</label>
          <textarea *ngIf="p.cle === 'COORDONNEES_VIREMENT'" rows="3" [(ngModel)]="p.valeur"></textarea>
          <select *ngIf="p.cle === 'EXIGER_TOTAL_CLIENT_A_RISQUE'" [(ngModel)]="p.valeur"><option value="false">Non</option><option value="true">Oui</option></select>
          <input *ngIf="p.cle !== 'COORDONNEES_VIREMENT' && p.cle !== 'EXIGER_TOTAL_CLIENT_A_RISQUE'" [(ngModel)]="p.valeur" />
          <div class="field-hint">{{ libelle(p.cle)[1] }}</div>
        </div>
      </div>
      <button class="btn btn-emerald" style="margin-top: 14px" (click)="sauverParametres()">Enregistrer les règles</button>
    </section>

    <section class="card" style="margin-bottom: 14px">
      <h3>Fermetures exceptionnelles</h3>
      <p class="muted small">Travaux, congés, événement privé… Aucune réservation possible pendant la période.</p>
      <div class="grid-4">
        <div><label>Espace</label><select [(ngModel)]="nf.zoneId"><option value="">Tout l'établissement</option><option *ngFor="let z of cat?.zones" [value]="z.id">{{ z.nom }}</option></select></div>
        <div><label>Du</label><input type="datetime-local" [(ngModel)]="nf.debut" /></div>
        <div><label>Au</label><input type="datetime-local" [(ngModel)]="nf.fin" /></div>
        <div><label>Motif</label><input [(ngModel)]="nf.motif" maxlength="200" /></div>
      </div>
      <button class="btn btn-emerald" style="margin-top: 10px" (click)="ajouterFermeture()" [disabled]="!nf.debut || !nf.fin || !nf.motif">Ajouter la fermeture</button>
      <table class="table" style="margin-top: 14px" *ngIf="fermetures.length">
        <tr><th>Espace</th><th>Du</th><th>Au</th><th>Motif</th><th></th></tr>
        <tr *ngFor="let f of fermetures">
          <td>{{ f.zone?.nom || 'Tout' }}</td><td>{{ f.debut | dateCourte }} {{ f.debut | heure }}</td><td>{{ f.fin | dateCourte }} {{ f.fin | heure }}</td><td>{{ f.motif }}</td>
          <td><button class="btn-link" (click)="supprimerFermeture(f.id)">Supprimer</button></td>
        </tr>
      </table>
    </section>

    <section class="card">
      <h3>Conditions générales (version {{ cat?.cgu?.version }})</h3>
      <p class="muted small">Enregistrer crée une nouvelle version. Chaque réservation garde la version acceptée par le client.</p>
      <label>Texte des conditions</label>
      <textarea rows="12" [(ngModel)]="cgu.texte"></textarea>
      <label style="margin-top: 10px">Texte du consentement droit à l'image</label>
      <textarea rows="2" [(ngModel)]="cgu.texteDroitImage"></textarea>
      <button class="btn btn-emerald" style="margin-top: 10px" (click)="sauverCgu()">Publier une nouvelle version</button>
    </section>
  `,
})
export class ParametresPageComponent implements OnInit {
  cat: Catalogue | null = null;
  parametres: { cle: string; valeur: string }[] = [];
  fermetures: any[] = [];
  nf = { zoneId: '', debut: '', fin: '', motif: '' };
  cgu = { texte: '', texteDroitImage: '' };
  erreur = '';
  message = '';

  constructor(private readonly api: ApiService) {}

  ngOnInit() {
    this.api.catalogueAdmin().subscribe((c) => {
      this.cat = c;
      this.cgu = { texte: c.cgu?.texte ?? '', texteDroitImage: c.cgu?.texteDroitImage ?? '' };
    });
    const ordre = Object.keys(LIBELLES);
    this.api.parametres().subscribe((p) => (this.parametres = p.map(({ cle, valeur }) => ({ cle, valeur })).sort((a, b) => ordre.indexOf(a.cle) - ordre.indexOf(b.cle))));
    this.chargerFermetures();
    const j = jourIso();
    this.nf.debut = `${j}T09:00`;
    this.nf.fin = `${j}T23:59`;
  }

  libelle(cle: string) {
    return LIBELLES[cle] ?? [cle, ''];
  }

  chargerFermetures() {
    this.api.fermetures().subscribe((f) => (this.fermetures = f));
  }

  ok(msg: string) {
    this.erreur = '';
    this.message = msg;
  }

  ko(e: unknown) {
    this.message = '';
    this.erreur = messageErreur(e);
  }

  sauverParametres() {
    this.api.majParametres(this.parametres).subscribe({ next: () => this.ok('Règles enregistrées.'), error: (e) => this.ko(e) });
  }

  /** Les heures saisies sont celles de Bamako (UTC+0). */
  private iso(local: string) {
    return `${local}:00Z`;
  }

  ajouterFermeture() {
    this.api.creerFermeture({ zoneId: this.nf.zoneId || null, debut: this.iso(this.nf.debut), fin: this.iso(this.nf.fin), motif: this.nf.motif }).subscribe({
      next: () => { this.ok('Fermeture ajoutée.'); this.nf.motif = ''; this.chargerFermetures(); },
      error: (e) => this.ko(e),
    });
  }

  supprimerFermeture(id: string) {
    if (!confirm('Supprimer cette fermeture ?')) return;
    this.api.supprimerFermeture(id).subscribe({ next: () => this.chargerFermetures(), error: (e) => this.ko(e) });
  }

  sauverCgu() {
    this.api.nouvellesCgu(this.cgu.texte, this.cgu.texteDroitImage).subscribe({
      next: () => { this.ok('Nouvelle version des conditions publiée.'); this.api.catalogueAdmin().subscribe((c) => (this.cat = c)); },
      error: (e) => this.ko(e),
    });
  }
}
