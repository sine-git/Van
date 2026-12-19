import { Catalogue, Creneau, DemandeReservation, OptionPrestation, Prestataire, TypeEvenement, Zone } from '../core/models';
import { ajouterJours, jourIso } from '../core/format';

/**
 * État du formulaire « demande de réservation », partagé par la page publique et le guichet :
 * mêmes règles (créneau qui fixe les heures, options selon le type, prestataires externes).
 */
export class DemandeForm {
  typeId = '';
  creneauId = '';
  zoneId = '';
  date = ajouterJours(jourIso(), 7);
  heureDebut = '18:00';
  heureFin = '23:00';
  nbPersonnes = 100;
  formuleDecoId = '';
  optionIds: string[] = [];
  libelleEvenement = '';
  traiteurExterne = false;
  decorateurExterne = false;
  prestataires: Record<'TRAITEUR' | 'DECORATEUR', Prestataire> = {
    TRAITEUR: { type: 'TRAITEUR', nom: '', telephone: '', engagementAccepte: false },
    DECORATEUR: { type: 'DECORATEUR', nom: '', telephone: '', engagementAccepte: false },
  };

  constructor(public cat: Catalogue) {}

  get type(): TypeEvenement | undefined {
    return this.cat.types.find((t) => t.id === this.typeId);
  }
  get creneau(): Creneau | undefined {
    return this.type?.creneaux.find((c) => c.id === this.creneauId);
  }
  get zone(): Zone | undefined {
    return this.cat.zones.find((z) => z.id === this.zoneId);
  }
  get options(): OptionPrestation[] {
    return this.cat.options.filter((o) => o.typeIds.includes(this.typeId));
  }
  get sansZone(): boolean {
    return !!this.type && !this.type.zoneObligatoire;
  }
  get prestatairesExternes(): boolean {
    return this.traiteurExterne || this.decorateurExterne;
  }

  choisirType(t: TypeEvenement) {
    this.typeId = t.id;
    this.creneauId = '';
    this.optionIds = this.optionIds.filter((id) => this.options.some((o) => o.id === id));
    if (!t.zoneObligatoire) this.zoneId = '';
    else if (!this.zoneId && this.cat.zones.length) this.zoneId = this.cat.zones[0].id;
    if (t.creneaux.length) this.choisirCreneau(t.creneaux[0]);
  }

  choisirCreneau(c: Creneau | null) {
    this.creneauId = c?.id ?? '';
    if (c) {
      this.heureDebut = c.heureDebut;
      this.heureFin = c.heureFinStandard;
    }
  }

  basculerOption(id: string) {
    this.optionIds = this.optionIds.includes(id) ? this.optionIds.filter((x) => x !== id) : [...this.optionIds, id];
  }

  /** Message si la demande est incomplète, sinon null. */
  manque(): string | null {
    if (!this.type) return 'Choisissez le type d’événement';
    if (this.type.zoneObligatoire && !this.zoneId) return 'Choisissez un espace';
    if (!this.date || !this.heureDebut || !this.heureFin) return 'Indiquez la date et les heures';
    if (!(this.nbPersonnes > 0)) return 'Indiquez le nombre de personnes';
    if (this.type.libelleLibre && !this.libelleEvenement.trim()) return 'Précisez la nature de l’événement';
    for (const p of this.listePrestataires()) {
      if (!p.nom.trim() || !p.telephone.trim()) return `Indiquez le nom et le téléphone du ${p.type === 'TRAITEUR' ? 'traiteur' : 'décorateur'} externe`;
      if (!p.engagementAccepte) return 'L’engagement des prestataires externes doit être accepté';
    }
    return null;
  }

  listePrestataires(): Prestataire[] {
    return [
      ...(this.traiteurExterne ? [this.prestataires.TRAITEUR] : []),
      ...(this.decorateurExterne ? [this.prestataires.DECORATEUR] : []),
    ];
  }

  demande(): DemandeReservation {
    return {
      typeEvenementId: this.typeId,
      ...(this.creneauId ? { creneauId: this.creneauId } : {}),
      ...(this.zoneId ? { zoneId: this.zoneId } : {}),
      date: this.date,
      heureDebut: this.heureDebut,
      heureFin: this.heureFin,
      nbPersonnes: Number(this.nbPersonnes),
      ...(this.formuleDecoId ? { formuleDecoId: this.formuleDecoId } : {}),
      ...(this.optionIds.length ? { optionIds: this.optionIds } : {}),
      ...(this.type?.libelleLibre ? { libelleEvenement: this.libelleEvenement.trim() } : {}),
      ...(this.prestatairesExternes ? { prestataires: this.listePrestataires() } : {}),
    };
  }

  /** Clé pour ne relancer le devis que si quelque chose a changé. */
  cle(): string {
    return JSON.stringify(this.demande());
  }
}
