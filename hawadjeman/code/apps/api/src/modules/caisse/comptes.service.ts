import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { MoyenPaiement, NatureEncaissement, Prisma, StatutSession, TypeRecu } from '@prisma/client';
import { court, masquerTelephone } from '../../common/journalisation';
import { Db } from '../../common/prisma.service';
import { NumerotationService } from '../../common/numerotation.service';
import { normaliserTelephone } from '../../common/telephone';

/** Natures qui comptent dans le paiement de la prestation (la caution est à part). */
export const NATURES_PRESTATION: NatureEncaissement[] = [
  NatureEncaissement.ACOMPTE,
  NatureEncaissement.SOLDE,
  NatureEncaissement.TOTAL,
  NatureEncaissement.REMBOURSEMENT,
];

/** Moyens pour lesquels la caissière doit saisir le numéro qui a payé. */
const MOYENS_AVEC_NUMERO: MoyenPaiement[] = [MoyenPaiement.ORANGE_MONEY, MoyenPaiement.MOOV_MONEY, MoyenPaiement.WAVE];

const TYPE_RECU: Record<NatureEncaissement, TypeRecu> = {
  ACOMPTE: TypeRecu.ENCAISSEMENT,
  SOLDE: TypeRecu.ENCAISSEMENT,
  TOTAL: TypeRecu.ENCAISSEMENT,
  CAUTION: TypeRecu.CAUTION,
  RESTITUTION_CAUTION: TypeRecu.RESTITUTION,
  REMBOURSEMENT: TypeRecu.REMBOURSEMENT,
};

/**
 * Argent d'une réservation. Le solde n'est jamais stocké : il est recalculé à partir
 * des encaissements, ce qui évite qu'un paiement en écrase un autre.
 */
@Injectable()
export class ComptesService {
  private readonly logger = new Logger(ComptesService.name);

  constructor(private readonly numeros: NumerotationService) {}

  /** Total, payé, reste à payer et caution détenue. La caution n'entre jamais dans le montant payé. */
  async etat(db: Db, reservationId: string) {
    const r = await db.reservation.findUniqueOrThrow({ where: { id: reservationId }, select: { totalFige: true, statut: true } });
    const parNature = await db.encaissement.groupBy({ by: ['nature'], where: { reservationId }, _sum: { montant: true } });
    const somme = (natures: NatureEncaissement[]) =>
      parNature.filter((g) => natures.includes(g.nature)).reduce((s, g) => s + (g._sum.montant ?? 0), 0);
    const montantPaye = somme(NATURES_PRESTATION);
    return {
      totalFige: r.totalFige,
      montantPaye,
      soldeRestant: r.statut === 'ANNULEE' ? 0 : Math.max(0, r.totalFige - montantPaye),
      cautionNette: somme([NatureEncaissement.CAUTION, NatureEncaissement.RESTITUTION_CAUTION]),
    };
  }

  /** Session de caisse ouverte de l'utilisateur, obligatoire pour tout encaissement au guichet. */
  async sessionOuverte(db: Db, utilisateurId: string) {
    const session = await db.sessionCaisse.findFirst({ where: { caissiereId: utilisateurId, statut: StatutSession.OUVERTE } });
    if (!session) throw new BadRequestException('Ouvrez votre caisse avant d’encaisser');
    return session;
  }

  /**
   * Enregistre un mouvement d'argent et crée son reçu, dans la transaction de l'appelant.
   * Un montant négatif est une sortie (remboursement, restitution de caution).
   */
  async enregistrer(
    tx: Prisma.TransactionClient,
    e: {
      reservationId: string;
      nature: NatureEncaissement;
      moyen: MoyenPaiement;
      montant: number;
      sessionId?: string | null;
      transactionId?: string | null;
      referenceExterne?: string | null;
      telephonePayeur?: string | null;
      commentaire?: string | null;
      encaisseParId?: string | null;
    },
  ) {
    if (e.moyen !== MoyenPaiement.ESPECES && e.sessionId && !e.transactionId && !e.referenceExterne?.trim()) {
      throw new BadRequestException('Indiquez la référence de la transaction (mobile money ou virement)');
    }
    // Le numéro n'a de sens que pour ces moyens : s'il est envoyé avec un autre, il est ignoré.
    const telephonePayeur = MOYENS_AVEC_NUMERO.includes(e.moyen) && e.telephonePayeur ? normaliserTelephone(e.telephonePayeur) : null;
    // Exigé pour l'argent reçu au guichet, pas pour les sorties (remboursement, restitution).
    if (MOYENS_AVEC_NUMERO.includes(e.moyen) && e.sessionId && e.montant > 0 && !telephonePayeur) {
      throw new BadRequestException('Indiquez le numéro de téléphone qui a payé (8 chiffres)');
    }
    const encaissement = await tx.encaissement.create({
      data: {
        reservationId: e.reservationId,
        nature: e.nature,
        moyen: e.moyen,
        montant: e.montant,
        sessionId: e.sessionId ?? null,
        transactionId: e.transactionId ?? null,
        referenceExterne: e.referenceExterne?.trim() || null,
        telephonePayeur,
        commentaire: e.commentaire ?? null,
        encaisseParId: e.encaisseParId ?? null,
      },
    });
    const recu = await tx.recu.create({
      data: { numero: await this.numeros.suivant(tx, 'REC'), encaissementId: encaissement.id, type: TYPE_RECU[e.nature] },
    });
    this.logger.log(`${e.nature} ${e.montant} FCFA par ${e.moyen}${telephonePayeur ? ` (${masquerTelephone(telephonePayeur)})` : ''}, réservation ${court(e.reservationId)}, reçu ${recu.numero}`);
    return { encaissement, recu };
  }

  /** Crée la facture de la réservation, ou renvoie celle qui existe déjà. */
  async emettreFacture(tx: Prisma.TransactionClient, reservationId: string) {
    const existante = await tx.facture.findUnique({ where: { reservationId } });
    if (existante) return existante;
    const r = await tx.reservation.findUniqueOrThrow({ where: { id: reservationId }, select: { totalFige: true } });
    const facture = await tx.facture.create({
      data: { numero: await this.numeros.suivant(tx, 'FAC'), reservationId, montantTotal: r.totalFige },
    });
    this.logger.log(`Facture ${facture.numero} émise : ${r.totalFige} FCFA`);
    return facture;
  }

  /** Crée un avoir qui diminue une facture ; un montant nul est ignoré. */
  async emettreAvoir(tx: Prisma.TransactionClient, factureNumero: string, montant: number, motif: string) {
    if (montant <= 0) return null;
    const avoir = await tx.avoir.create({ data: { numero: await this.numeros.suivant(tx, 'AV'), factureNumero, montant, motif } });
    this.logger.log(`Avoir ${avoir.numero} de ${montant} FCFA sur la facture ${factureNumero}`);
    return avoir;
  }
}
