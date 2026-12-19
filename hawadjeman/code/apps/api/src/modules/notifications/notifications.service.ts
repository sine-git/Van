import { Injectable, Logger } from '@nestjs/common';
import { CanalNotification, StatutNotification } from '@prisma/client';
import { Db, PrismaService } from '../../common/prisma.service';

/** Envoi effectif d'un message. Le pilote « log » écrit dans la console (développement). */
export interface PiloteNotification {
  envoyer(canal: CanalNotification, destinataire: string, message: string): Promise<void>;
}

class PiloteLog implements PiloteNotification {
  private readonly logger = new Logger('Notifications');
  async envoyer(canal: CanalNotification, destinataire: string, message: string) {
    this.logger.log(`[${canal}] → ${destinataire} : ${message}`);
  }
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pilote: PiloteNotification = new PiloteLog();

  constructor(private readonly prisma: PrismaService) {}

  async planifier(
    db: Db,
    params: { clientId: string; reservationId?: string; modele: string; message: string; prevueLe?: Date; canal?: CanalNotification },
  ) {
    await db.notification.create({
      data: {
        clientId: params.clientId,
        reservationId: params.reservationId,
        modele: params.modele,
        message: params.message,
        prevueLe: params.prevueLe ?? new Date(),
        canal: params.canal ?? CanalNotification.SMS,
      },
    });
  }

  /** Annule les messages encore à venir d'une réservation (ex. rappels de solde une fois soldée). */
  async annulerPrevues(db: Db, reservationId: string, modeles?: string[]) {
    await db.notification.updateMany({
      where: { reservationId, statut: StatutNotification.PREVUE, ...(modeles ? { modele: { in: modeles } } : {}) },
      data: { statut: StatutNotification.ANNULEE },
    });
  }

  /** Envoie les messages arrivés à échéance. Appelé chaque minute par la tâche programmée. */
  async envoyerEnAttente(limite = 50): Promise<number> {
    const aEnvoyer = await this.prisma.notification.findMany({
      where: { statut: StatutNotification.PREVUE, prevueLe: { lte: new Date() } },
      include: { client: { select: { telephone: true, email: true } } },
      orderBy: { prevueLe: 'asc' },
      take: limite,
    });
    for (const n of aEnvoyer) {
      const destinataire = n.canal === CanalNotification.EMAIL ? n.client.email ?? '' : n.client.telephone;
      try {
        await this.pilote.envoyer(n.canal, destinataire, n.message);
        await this.prisma.notification.update({ where: { id: n.id }, data: { statut: StatutNotification.ENVOYEE, envoyeeLe: new Date() } });
      } catch (e) {
        this.logger.warn(`Échec d'envoi ${n.id} : ${(e as Error).message}`);
        await this.prisma.notification.update({ where: { id: n.id }, data: { statut: StatutNotification.ECHEC, erreur: (e as Error).message } });
      }
    }
    return aEnvoyer.length;
  }

  /** Envoi immédiat sans file (codes de connexion). */
  async envoyerDirect(telephone: string, message: string) {
    await this.pilote.envoyer(CanalNotification.SMS, telephone, message);
  }
}
