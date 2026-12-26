import { BadRequestException, Injectable } from '@nestjs/common';
import { Db, PrismaService } from './prisma.service';
import { estHeureValide } from './temps';

type TypeParam = 'entier' | 'heure' | 'booleen' | 'texte' | 'liste-entiers';

/** Description et validation de chaque paramètre réglable. */
export const DEFINITION_PARAMETRES: Record<string, TypeParam> = {
  HEURE_SUP_PRIX: 'entier',
  BATTEMENT_HEURES: 'entier',
  HEURE_OUVERTURE: 'heure',
  HEURE_LIMITE_JOUR: 'heure',
  CAUTION_MONTANT: 'entier',
  ACOMPTE_POURCENTAGE: 'entier',
  BLOCAGE_EN_LIGNE_MINUTES: 'entier',
  BLOCAGE_VIREMENT_HEURES: 'entier',
  SEUIL_ANNULATIONS_ALERTE: 'entier',
  EXIGER_TOTAL_CLIENT_A_RISQUE: 'booleen',
  RAPPELS_SOLDE_JOURS: 'liste-entiers',
  DELAI_SOLDE_JOURS: 'entier',
  NOM_ETABLISSEMENT: 'texte',
  ADRESSE_ETABLISSEMENT: 'texte',
  TELEPHONE_ETABLISSEMENT: 'texte',
  EMAIL_ETABLISSEMENT: 'texte',
  RCCM_ETABLISSEMENT: 'texte',
  COORDONNEES_VIREMENT: 'texte',
};

export interface Parametres {
  heureSupPrix: number;
  battementHeures: number;
  heureOuverture: string;
  heureLimiteJour: string;
  cautionMontant: number;
  acomptePourcentage: number;
  blocageEnLigneMinutes: number;
  blocageVirementHeures: number;
  seuilAnnulationsAlerte: number;
  exigerTotalClientARisque: boolean;
  rappelsSoldeJours: number[];
  /** Le solde doit être payé ce nombre de jours avant l'événement. */
  delaiSoldeJours: number;
  nomEtablissement: string;
  adresseEtablissement: string;
  telephoneEtablissement: string;
  emailEtablissement: string;
  rccmEtablissement: string;
  coordonneesVirement: string;
}

/** Règles de gestion modifiables par l'administrateur, avec une valeur par défaut pour chacune. */
@Injectable()
export class ParametresService {
  constructor(private readonly prisma: PrismaService) {}

  /** Relit les paramètres à chaque appel : un changement s'applique tout de suite, sans redémarrage. */
  async lire(db: Db = this.prisma): Promise<Parametres> {
    const lignes = await db.parametre.findMany();
    const v = Object.fromEntries(lignes.map((l) => [l.cle, l.valeur]));
    const entier = (cle: string, defaut: number) => (v[cle] !== undefined ? Number(v[cle]) : defaut);
    return {
      heureSupPrix: entier('HEURE_SUP_PRIX', 25000),
      battementHeures: entier('BATTEMENT_HEURES', 3),
      heureOuverture: v.HEURE_OUVERTURE ?? '09:00',
      heureLimiteJour: v.HEURE_LIMITE_JOUR ?? '00:00',
      cautionMontant: entier('CAUTION_MONTANT', 250000),
      acomptePourcentage: entier('ACOMPTE_POURCENTAGE', 50),
      blocageEnLigneMinutes: entier('BLOCAGE_EN_LIGNE_MINUTES', 15),
      blocageVirementHeures: entier('BLOCAGE_VIREMENT_HEURES', 48),
      seuilAnnulationsAlerte: entier('SEUIL_ANNULATIONS_ALERTE', 2),
      exigerTotalClientARisque: v.EXIGER_TOTAL_CLIENT_A_RISQUE === 'true',
      rappelsSoldeJours: (v.RAPPELS_SOLDE_JOURS ?? '7,3,1')
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0),
      delaiSoldeJours: entier('DELAI_SOLDE_JOURS', 7),
      nomEtablissement: v.NOM_ETABLISSEMENT ?? 'HAWA DJEMAN PRESTIGE',
      adresseEtablissement: v.ADRESSE_ETABLISSEMENT ?? '',
      telephoneEtablissement: v.TELEPHONE_ETABLISSEMENT ?? '',
      emailEtablissement: v.EMAIL_ETABLISSEMENT ?? '',
      rccmEtablissement: v.RCCM_ETABLISSEMENT ?? '',
      coordonneesVirement: v.COORDONNEES_VIREMENT ?? '',
    };
  }

  /** Vérifie qu'une valeur saisie par l'administrateur est cohérente avec le paramètre. */
  valider(cle: string, valeur: string): string {
    const type = DEFINITION_PARAMETRES[cle];
    if (!type) throw new BadRequestException(`Paramètre inconnu : ${cle}`);
    const v = valeur.trim();
    switch (type) {
      case 'entier':
        if (!/^\d+$/.test(v)) throw new BadRequestException(`${cle} doit être un nombre entier positif`);
        if (cle === 'ACOMPTE_POURCENTAGE' && (Number(v) < 1 || Number(v) > 100)) {
          throw new BadRequestException('Le pourcentage d’acompte doit être entre 1 et 100');
        }
        return String(Number(v));
      case 'heure':
        if (!estHeureValide(v)) throw new BadRequestException(`${cle} doit être une heure au format HH:mm`);
        return v;
      case 'booleen':
        if (v !== 'true' && v !== 'false') throw new BadRequestException(`${cle} doit valoir true ou false`);
        return v;
      case 'liste-entiers':
        if (!/^\d+(\s*,\s*\d+)*$/.test(v)) throw new BadRequestException(`${cle} doit être une liste de nombres, ex. 7,3,1`);
        return v.replace(/\s/g, '');
      default:
        return v;
    }
  }
}
