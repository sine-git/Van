import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { court } from './journalisation';
import { Db, PrismaService } from './prisma.service';

/** Journal des actions sensibles : qui, quoi, quand, valeurs avant/après. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger('Audit');

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Enregistre une action. `db` = transaction en cours : si elle échoue, la trace est annulée avec elle.
   * La ligne de log, elle, reste : elle est donc suivie d'une erreur HTTP quand l'opération n'a pas abouti.
   */
  async tracer(
    db: Db | null,
    params: {
      utilisateurId?: string | null;
      action: string;
      entite: string;
      entiteId?: string | null;
      avant?: unknown;
      apres?: unknown;
    },
  ) {
    await (db ?? this.prisma).journalAudit.create({
      data: {
        utilisateurId: params.utilisateurId ?? null,
        action: params.action,
        entite: params.entite,
        entiteId: params.entiteId ?? null,
        avant: params.avant === undefined ? Prisma.JsonNull : (JSON.parse(JSON.stringify(params.avant)) as Prisma.InputJsonValue),
        apres: params.apres === undefined ? Prisma.JsonNull : (JSON.parse(JSON.stringify(params.apres)) as Prisma.InputJsonValue),
      },
    });
    // Les valeurs avant/après restent en base : elles peuvent contenir des données personnelles.
    this.logger.log(`${params.action} ${params.entite} ${court(params.entiteId)} par ${params.utilisateurId ? court(params.utilisateurId) : 'le système ou un client'}`);
  }
}
