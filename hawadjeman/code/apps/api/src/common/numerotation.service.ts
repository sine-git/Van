import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { dateLocale } from './temps';

export type TypeNumero = 'RES' | 'FAC' | 'REC' | 'AV';

/**
 * Numérotation séquentielle sans trou : FAC-2026-000001, FAC-2026-000002…
 * Le compteur est incrémenté dans la transaction de l'appelant : si elle échoue,
 * l'incrément est annulé avec elle, donc aucun numéro n'est perdu.
 * La ligne du compteur reste verrouillée jusqu'à la fin de la transaction,
 * ce qui empêche deux factures d'obtenir le même numéro.
 */
@Injectable()
export class NumerotationService {
  /** Prochain numéro de la série, ex. FAC-2026-000005. */
  async suivant(tx: Prisma.TransactionClient, type: TypeNumero, quand = new Date()): Promise<string> {
    const annee = Number(dateLocale(quand).slice(0, 4));
    const [ligne] = await tx.$queryRaw<{ dernierNumero: number }[]>`
      INSERT INTO "sequence_numerotation" ("type", "annee", "dernierNumero")
      VALUES (${type}, ${annee}, 1)
      ON CONFLICT ("type", "annee")
      DO UPDATE SET "dernierNumero" = "sequence_numerotation"."dernierNumero" + 1
      RETURNING "dernierNumero"`;
    return `${type}-${annee}-${String(ligne.dernierNumero).padStart(6, '0')}`;
  }
}
