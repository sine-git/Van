import { Injectable, Logger } from '@nestjs/common';
import { CanalNotification, StatutNotification } from '@prisma/client';
import { court, masquerTelephone } from '../../common/journalisation';
import { Db, PrismaService } from '../../common/prisma.service';

/**
 * Envoi effectif d'un message. Pour brancher un vrai fournisseur (API Orange, agrégateur SMS…) :
 * écrire une classe qui implémente cette interface et l'ajouter dans creerPilote().
 * `envoyer` doit lever une erreur si le fournisseur refuse le message.
 */
export interface PiloteNotification {
  envoyer(canal: CanalNotification, destinataire: string, message: string): Promise<void>;
}

/**
 * Pilote de développement : AUCUN SMS ne part, le message est seulement écrit dans la console.
 * En production, le texte est masqué car il peut contenir un code de connexion.
 */
class PiloteLog implements PiloteNotification {
  private readonly logger = new Logger('Notifications');
  async envoyer(canal: CanalNotification, destinataire: string, message: string) {
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(`[${canal}] → ${masquerTelephone(destinataire)} : message NON envoyé, aucun fournisseur SMS n'est branché`);
      return;
    }
    this.logger.log(`[${canal}] (simulation) → ${masquerTelephone(destinataire)} : ${message}`);
  }
}

/** Choisit le pilote selon NOTIFICATION_DRIVER. Seul « log » existe pour l'instant. */
function creerPilote(logger: Logger): PiloteNotification {
  const nom = process.env.NOTIFICATION_DRIVER || 'log';
  if (nom !== 'log') logger.error(`NOTIFICATION_DRIVER « ${nom} » inconnu : aucun SMS ne sera envoyé`);
  else logger.warn('Pilote « log » : les SMS sont simulés, aucun message ne part vers les clients');
  return new PiloteLog();
}

/**
 * Messages aux clients. Ils sont d'abord enregistrés en base (statut PREVUE), dans la même
 * transaction que la réservation, puis envoyés par la tâche programmée. Ainsi une panne du
 * fournisseur SMS ne bloque jamais une réservation, et une réservation annulée n'envoie rien.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly pilote: PiloteNotification = creerPilote(this.logger);

  constructor(private readonly prisma: PrismaService) {}

  /** Met un message en file, à envoyer dès que possible ou à la date `prevueLe` (rappels). */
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
    this.logger.debug(`${params.modele} planifié pour la réservation ${court(params.reservationId)}, le ${(params.prevueLe ?? new Date()).toISOString()}`);
  }

  /** Annule les messages encore à venir d'une réservation (ex. rappels de solde une fois soldée). */
  async annulerPrevues(db: Db, reservationId: string, modeles?: string[]) {
    const { count } = await db.notification.updateMany({
      where: { reservationId, statut: StatutNotification.PREVUE, ...(modeles ? { modele: { in: modeles } } : {}) },
      data: { statut: StatutNotification.ANNULEE },
    });
    if (count) this.logger.log(`${count} message(s) prévu(s) annulé(s) pour la réservation ${court(reservationId)}`);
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
        this.logger.debug(`${n.modele} ${court(n.id)} traité`);
      } catch (e) {
        // Pas de nouvel essai automatique : le message reste en ECHEC avec son erreur en base.
        this.logger.error(`Échec d'envoi ${n.modele} ${court(n.id)} vers ${masquerTelephone(destinataire)} : ${(e as Error).message}`);
        await this.prisma.notification.update({ where: { id: n.id }, data: { statut: StatutNotification.ECHEC, erreur: (e as Error).message } });
      }
    }
    return aEnvoyer.length;
  }

  /** Envoi immédiat sans file (codes de connexion). */
  async envoyerDirect(telephone: string, message: string) {
    try {
      await this.pilote.envoyer(CanalNotification.SMS, telephone, message);
    } catch (e) {
      // Le client attend son code : l'erreur remonte pour qu'il puisse réessayer.
      this.logger.error(`Échec d'envoi direct vers ${masquerTelephone(telephone)} : ${(e as Error).message}`);
      throw e;
    }
  }
}
