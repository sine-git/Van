import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { MoyenPaiement, Prisma, StatutSession } from '@prisma/client';
import { AuditService } from '../../common/audit.service';
import { JetonPersonnel } from '../../common/auth';
import { Db, PrismaService } from '../../common/prisma.service';
import { ajouterHeures, bornesJour } from '../../common/temps';

/**
 * Sessions de caisse (inspiré des « vacations » de Kaabu) :
 * la caissière ouvre sa caisse avec un fond initial, chaque encaissement y est rattaché,
 * et à la clôture on compare les espèces comptées aux espèces attendues (écart de caisse).
 */
@Injectable()
export class CaisseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async ouvrir(utilisateur: JetonPersonnel, fondInitial: number) {
    const existante = await this.prisma.sessionCaisse.findFirst({ where: { caissiereId: utilisateur.sub, statut: StatutSession.OUVERTE } });
    if (existante) throw new BadRequestException('Votre caisse est déjà ouverte');
    const session = await this.prisma.sessionCaisse.create({ data: { caissiereId: utilisateur.sub, fondInitial } });
    await this.audit.tracer(null, { utilisateurId: utilisateur.sub, action: 'OUVERTURE_CAISSE', entite: 'SessionCaisse', entiteId: session.id, apres: { fondInitial } });
    return this.resume(session.id);
  }

  async courante(utilisateur: JetonPersonnel) {
    const session = await this.prisma.sessionCaisse.findFirst({ where: { caissiereId: utilisateur.sub, statut: StatutSession.OUVERTE } });
    return session ? this.resume(session.id) : null;
  }

  async cloturer(utilisateur: JetonPersonnel, especesComptees: number, commentaire?: string) {
    return this.prisma.transaction(async (tx) => {
      const session = await tx.sessionCaisse.findFirst({ where: { caissiereId: utilisateur.sub, statut: StatutSession.OUVERTE } });
      if (!session) throw new BadRequestException('Aucune caisse ouverte');
      const { especesTheoriques } = await this.totaux(tx, session.id, session.fondInitial);
      const ecart = especesComptees - especesTheoriques;
      await tx.sessionCaisse.update({
        where: { id: session.id },
        data: { statut: StatutSession.FERMEE, fermeeLe: new Date(), especesComptees, especesTheoriques, ecart, commentaire: commentaire?.trim() || null },
      });
      await this.audit.tracer(tx, { utilisateurId: utilisateur.sub, action: 'CLOTURE_CAISSE', entite: 'SessionCaisse', entiteId: session.id, apres: { especesComptees, especesTheoriques, ecart } });
      return this.resume(session.id, tx);
    });
  }

  async consulter(id: string, utilisateur: JetonPersonnel) {
    const session = await this.prisma.sessionCaisse.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Session introuvable');
    if (utilisateur.role !== 'ADMIN' && session.caissiereId !== utilisateur.sub) throw new ForbiddenException();
    return this.resume(id);
  }

  async liste(du?: string, au?: string) {
    return this.prisma.sessionCaisse.findMany({
      where: {
        ouverteLe: { ...(du ? { gte: bornesJour(du).debut } : {}), ...(au ? { lt: bornesJour(au).fin } : {}) },
      },
      orderBy: { ouverteLe: 'desc' },
      take: 200,
      include: { caissiere: { select: { nom: true } } },
    });
  }

  /** Ferme les caisses oubliées depuis plus de 20 h (comme le cron de clôture de Kaabu). */
  async fermerOubliees(): Promise<number> {
    const oubliees = await this.prisma.sessionCaisse.findMany({
      where: { statut: StatutSession.OUVERTE, ouverteLe: { lt: ajouterHeures(new Date(), -20) } },
    });
    for (const s of oubliees) {
      const { especesTheoriques } = await this.totaux(this.prisma, s.id, s.fondInitial);
      await this.prisma.sessionCaisse.update({
        where: { id: s.id },
        data: { statut: StatutSession.FERMEE_AUTO, fermeeLe: new Date(), especesTheoriques, commentaire: 'Fermée automatiquement : espèces non comptées' },
      });
      await this.audit.tracer(null, { action: 'CLOTURE_CAISSE_AUTO', entite: 'SessionCaisse', entiteId: s.id });
    }
    return oubliees.length;
  }

  private async totaux(db: Db, sessionId: string, fondInitial: number) {
    const parMoyen = await db.encaissement.groupBy({ by: ['moyen'], where: { sessionId }, _sum: { montant: true }, _count: true });
    const especes = parMoyen.find((g) => g.moyen === MoyenPaiement.ESPECES)?._sum.montant ?? 0;
    return {
      parMoyen: parMoyen.map((g) => ({ moyen: g.moyen, montant: g._sum.montant ?? 0, nombre: g._count })),
      totalEncaisse: parMoyen.reduce((s, g) => s + (g._sum.montant ?? 0), 0),
      especesTheoriques: fondInitial + especes,
    };
  }

  private async resume(id: string, db: Db = this.prisma) {
    const session = await db.sessionCaisse.findUniqueOrThrow({
      where: { id },
      include: {
        caissiere: { select: { nom: true } },
        encaissements: {
          orderBy: { encaisseLe: 'desc' },
          include: { recu: true, reservation: { select: { id: true, reference: true, client: { select: { nom: true, prenom: true } } } } },
        },
      },
    });
    return { ...session, ...(await this.totaux(db, id, session.fondInitial)) };
  }
}

export type ResumeSession = Prisma.PromiseReturnType<CaisseService['courante']>;
