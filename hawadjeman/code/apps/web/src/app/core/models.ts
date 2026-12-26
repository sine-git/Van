/** Types renvoyés par l'API (apps/api). Montants en FCFA entiers, dates en ISO. */

export type Role = 'CAISSIERE' | 'ADMIN';
export type UniteTarif = 'FORFAIT' | 'HEURE' | 'PAR_PERSONNE';
export type StatutReservation = 'EN_COURS_PAIEMENT' | 'ATTENTE_VIREMENT' | 'ACOMPTE_VERSE' | 'CONFIRMEE' | 'TERMINEE' | 'ANNULEE';
export type MoyenPaiement = 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'VIREMENT';
export type NatureEncaissement = 'ACOMPTE' | 'SOLDE' | 'TOTAL' | 'CAUTION' | 'RESTITUTION_CAUTION' | 'REMBOURSEMENT';
export type StatutCaution = 'DUE' | 'ENCAISSEE' | 'RESTITUEE' | 'RETENUE_PARTIELLE' | 'RETENUE_TOTALE';
export type EmplacementMedia = 'HERO' | 'ZONE' | 'TYPE_EVENEMENT' | 'GALERIE';

export interface Media {
  id: string;
  type: 'IMAGE' | 'VIDEO';
  emplacement: EmplacementMedia;
  zoneId: string | null;
  typeEvenementId: string | null;
  url: string;
  srcset: string;
  miniature: string;
  largeur: number | null;
  hauteur: number | null;
  texteAlt: string;
  legende: string;
  ordre: number;
  actif: boolean;
}

export interface Zone {
  id: string;
  code: string;
  nom: string;
  description: string;
  capacite: number;
  /** « Tout l'espace » : bloque toutes les autres zones. */
  toutLeSite?: boolean;
  ordre: number;
  actif: boolean;
  photos: Media[];
}

export interface Creneau {
  id: string;
  typeEvenementId: string;
  code: string;
  libelle: string;
  heureDebut: string;
  heureFinStandard: string;
  ordre: number;
  actif: boolean;
}

export interface TypeEvenement {
  id: string;
  code: string;
  nom: string;
  description: string;
  zoneObligatoire: boolean;
  bloqueZone: boolean;
  libelleLibre: boolean;
  ordre: number;
  actif: boolean;
  creneaux: Creneau[];
  optionIds: string[];
}

export interface FormuleDeco {
  id: string;
  code: string;
  nom: string;
  description: string;
  prixParPersonne: number;
  ordre: number;
  actif: boolean;
}

export interface OptionPrestation {
  id: string;
  code: string;
  nom: string;
  description: string;
  prix: number;
  unite: UniteTarif;
  surDevis: boolean;
  actif: boolean;
  typeIds: string[];
}

export interface Tarif {
  id: string;
  typeEvenementId: string;
  zoneId: string | null;
  creneauId: string | null;
  montant: number;
  unite: UniteTarif;
  /** Forfait valable jusqu'à ce nombre de personnes ; au-delà, prixPersonneSup par personne. */
  personnesIncluses?: number | null;
  prixPersonneSup?: number | null;
  valideDu: string;
  valideAu: string | null;
}

export interface Catalogue {
  zones: Zone[];
  types: TypeEvenement[];
  formules: FormuleDeco[];
  options: OptionPrestation[];
  cgu: { version: number; texte: string; texteDroitImage: string } | null;
  regles: {
    heureOuverture: string;
    battementHeures: number;
    heureSupPrix: number;
    cautionMontant: number;
    acomptePourcentage: number;
    blocageEnLigneMinutes: number;
    blocageVirementHeures: number;
  };
  tarifs?: Tarif[];
}

export interface Ligne {
  type: 'LOCATION' | 'DECORATION' | 'OPTION' | 'HEURE_SUP' | 'REMISE';
  libelle: string;
  quantite: number;
  prixUnitaire: number;
  montant: number;
}

export interface Conflit {
  type: 'RESERVATION' | 'FERMETURE';
  debut: string;
  fin: string;
  libelle: string;
}

export interface Devis {
  disponible: boolean;
  conflits: Conflit[];
  debut: string;
  fin: string;
  finStandard: string;
  finBlocage: string | null;
  heuresSup: number;
  lignes: Ligne[];
  total: number;
  acompteMinimum: number;
  /** Date limite du solde (null si la totalité est due tout de suite). */
  dateLimiteSolde?: string | null;
  soldeImmediat?: boolean;
  caution: number;
}

export interface Prestataire {
  type: 'TRAITEUR' | 'DECORATEUR';
  nom: string;
  telephone: string;
  engagementAccepte: boolean;
}

export interface DemandeReservation {
  typeEvenementId: string;
  creneauId?: string;
  zoneId?: string;
  date: string;
  heureDebut: string;
  heureFin: string;
  nbPersonnes: number;
  formuleDecoId?: string;
  optionIds?: string[];
  libelleEvenement?: string;
  prestataires?: Prestataire[];
}

export interface ClientSaisi {
  telephone: string;
  nom: string;
  prenom: string;
  email?: string;
}

export interface Client {
  id: string;
  telephone: string;
  nom: string;
  prenom: string;
  email: string | null;
  nbReservations: number;
  nbAnnulations: number;
}

export interface Encaissement {
  id: string;
  nature: NatureEncaissement;
  moyen: MoyenPaiement;
  montant: number;
  referenceExterne: string | null;
  telephonePayeur: string | null;
  commentaire: string | null;
  encaisseLe: string;
  recu: { numero: string } | null;
  encaissePar?: { nom: string } | null;
}

export interface Reservation {
  id: string;
  reference: string;
  statut: StatutReservation;
  canal: 'EN_LIGNE' | 'GUICHET';
  debut: string;
  finPrevue: string;
  finStandard: string;
  heuresSup: number;
  nbPersonnes: number;
  libelleEvenement: string | null;
  droitImage: boolean;
  notes: string;
  motifAnnulation: string | null;
  totalFige: number;
  acompteMinimum: number;
  dateLimiteSolde: string;
  createdAt: string;
  client: Client;
  typeEvenement: { id: string; code: string; nom: string };
  creneau: { id: string; code: string; libelle: string } | null;
  zone: { id: string; code: string; nom: string } | null;
  formuleDeco: { id: string; nom: string } | null;
  lignes: (Ligne & { id: string })[];
  occupation: { statut: string; debut: string; finBlocage: string; expireLe: string | null } | null;
  prestataires: (Prestataire & { id: string })[];
  caution: { montant: number; statut: StatutCaution; montantRetenu: number; motifRetenue: string | null } | null;
  encaissements: Encaissement[];
  facture: { numero: string; statut: string; avoirs: { numero: string; montant: number; motif: string }[] } | null;
  creePar: { nom: string } | null;
  montantPaye: number;
  soldeRestant: number;
  cautionNette: number;
}

export interface ReservationListe {
  id: string;
  reference: string;
  statut: StatutReservation;
  canal: 'EN_LIGNE' | 'GUICHET';
  debut: string;
  finPrevue: string;
  nbPersonnes: number;
  totalFige: number;
  montantPaye: number;
  soldeRestant: number;
  joursRestants?: number;
  client: { nom: string; prenom: string; telephone: string; nbAnnulations: number };
  typeEvenement: { nom: string };
  creneau: { libelle: string } | null;
  zone: { nom: string } | null;
  facture: { numero: string } | null;
  caution: { statut: StatutCaution; montant: number } | null;
}

export interface FicheClient {
  telephone: string;
  client: (Client & { reservations: { id: string; reference: string; debut: string; statut: StatutReservation; totalFige: number; typeEvenement: { nom: string }; zone: { nom: string } | null }[] }) | null;
  alerte: string | null;
}

export interface SessionCaisse {
  id: string;
  ouverteLe: string;
  fermeeLe: string | null;
  statut: 'OUVERTE' | 'FERMEE' | 'FERMEE_AUTO';
  fondInitial: number;
  especesComptees: number | null;
  especesTheoriques: number;
  ecart: number | null;
  commentaire: string | null;
  caissiere: { nom: string };
  parMoyen: { moyen: MoyenPaiement; montant: number; nombre: number }[];
  totalEncaisse: number;
  encaissements: (Encaissement & { reservation: { id: string; reference: string; client: { nom: string; prenom: string } } })[];
}

export interface Utilisateur {
  id: string;
  nom: string;
  identifiant: string;
  role: Role;
  actif?: boolean;
}

export interface SuiviPublic {
  id: string;
  reference: string;
  statut: StatutReservation;
  motifAnnulation: string | null;
  typeEvenement: string;
  creneau: string | null;
  zone: string | null;
  debut: string;
  fin: string;
  nbPersonnes: number;
  client: { prenom: string; nom: string; telephone: string };
  lignes: Ligne[];
  total: number;
  montantPaye: number;
  soldeRestant: number;
  caution: { montant: number; statut: StatutCaution } | null;
  expireLe: string | null;
  facture: string | null;
  coordonneesVirement: string | null;
  derniereTransaction: { id: string; statut: string; operateur: MoyenPaiement; message: string | null } | null;
}

export interface Transaction {
  id: string;
  reservationId: string;
  statut: 'INITIEE' | 'EN_ATTENTE' | 'SUCCES' | 'ECHEC' | 'EXPIREE';
  montant: number;
  operateur: MoyenPaiement;
  message: string | null;
  simulation: boolean;
}

export interface Site {
  textes: Record<string, string>;
  hero: Media[];
  galerie: Media[];
  zones: Media[];
  typesEvenement: Media[];
}

export interface PlageOccupee {
  debut: string;
  fin: string;
  motif: string;
}

export interface DisponibiliteZone {
  zoneId: string;
  code: string;
  nom: string;
  plagesPrises: PlageOccupee[];
}

export interface PlanningLigne {
  id: string;
  reference: string;
  debut: string;
  finPrevue: string;
  statut: StatutReservation;
  canal: string;
  nbPersonnes: number;
  libelleEvenement: string | null;
  zone: { id: string; code: string; nom: string } | null;
  typeEvenement: { code: string; nom: string };
  creneau: { libelle: string } | null;
  client: { nom: string; prenom: string; telephone: string };
  occupation: { finBlocage: string; statut: string } | null;
  totalFige: number;
}
