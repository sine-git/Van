import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Db, PrismaService } from './prisma.service';

/** Journal des actions sensibles : qui, quoi, quand, valeurs avant/après. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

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
  }
}
