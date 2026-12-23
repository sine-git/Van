/**
 * Calcul du prix d'une réservation — fonction pure, sans base de données.
 * Toutes les règles de prix du cahier des charges (RG-10 à RG-22, RG-50) sont ici,
 * ce qui permet de les tester isolément (calcul.spec.ts).
 */
import { TypeLigne, UniteTarif } from '@prisma/client';
import { heuresEntamees } from '../../common/temps';

export interface LigneCalculee {
  type: TypeLigne;
  libelle: string;
  quantite: number;
  prixUnitaire: number;
  montant: number;
}

export interface EntreeCalcul {
  debut: Date;
  fin: Date;
  /** Fin standard du créneau (ou minuit) : au-delà, heures supplémentaires. */
  finStandard: Date;
  nbPersonnes: number;
  location: { libelle: string; montant: number; unite: UniteTarif } | null;
  formuleDeco: { nom: string; prixParPersonne: number } | null;
  options: { nom: string; prix: number; unite: UniteTarif; surDevis: boolean }[];
  prixHeureSup: number;
  prestatairesExternes: boolean;
  montantCaution: number;
  /** Pourcentage minimum à verser (50 au guichet, 100 en ligne). */
  acomptePourcentage: number;
}

export interface ResultatCalcul {
  lignes: LigneCalculee[];
  heuresSup: number;
  total: number;
  acompteMinimum: number;
  /** Caution à part : elle n'entre pas dans le total facturé. */
  caution: number;
}

/** Nombre d'unités facturées : personnes, heures (une au minimum) ou forfait. */
function quantitePourUnite(unite: UniteTarif, nbPersonnes: number, heures: number): number {
  if (unite === UniteTarif.PAR_PERSONNE) return nbPersonnes;
  if (unite === UniteTarif.HEURE) return Math.max(1, heures);
  return 1;
}

/** Lignes de prix, heures supplémentaires, total, acompte et caution. Sans log : la fonction reste pure, l'appelant journalise. */
export function calculerPrix(e: EntreeCalcul): ResultatCalcul {
  const lignes: LigneCalculee[] = [];
  // Durée « normale » = jusqu'à la fin standard ; le reste est en heures sup.
  const finNormale = e.fin.getTime() < e.finStandard.getTime() ? e.fin : e.finStandard;
  const heuresNormales = heuresEntamees(e.debut, finNormale);
  const heuresSup = heuresEntamees(e.finStandard, e.fin);

  if (e.location) {
    const q = quantitePourUnite(e.location.unite, e.nbPersonnes, heuresNormales);
    lignes.push({ type: TypeLigne.LOCATION, libelle: e.location.libelle, quantite: q, prixUnitaire: e.location.montant, montant: q * e.location.montant });
  }

  if (e.formuleDeco) {
    lignes.push({
      type: TypeLigne.DECORATION,
      libelle: `${e.formuleDeco.nom} (par personne)`,
      quantite: e.nbPersonnes,
      prixUnitaire: e.formuleDeco.prixParPersonne,
      montant: e.nbPersonnes * e.formuleDeco.prixParPersonne,
    });
  }

  for (const o of e.options) {
    const q = quantitePourUnite(o.unite, e.nbPersonnes, heuresNormales);
    lignes.push({
      type: TypeLigne.OPTION,
      libelle: o.surDevis && o.prix === 0 ? `${o.nom} (sur devis)` : o.nom,
      quantite: q,
      prixUnitaire: o.prix,
      montant: q * o.prix,
    });
  }

  if (heuresSup > 0) {
    lignes.push({
      type: TypeLigne.HEURE_SUP,
      libelle: 'Heures supplémentaires',
      quantite: heuresSup,
      prixUnitaire: e.prixHeureSup,
      montant: heuresSup * e.prixHeureSup,
    });
  }

  const total = lignes.reduce((s, l) => s + l.montant, 0);
  return {
    lignes,
    heuresSup,
    total,
    acompteMinimum: Math.ceil((total * e.acomptePourcentage) / 100),
    caution: e.prestatairesExternes ? e.montantCaution : 0,
  };
}
