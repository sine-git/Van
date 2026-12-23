import { Injectable, Logger, Module } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../common/prisma.service';
import { ajouterHeures } from '../../common/temps';
import { CaisseModule } from '../caisse/caisse.module';
import { CaisseService } from '../caisse/caisse.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { NotificationsService } from '../notifications/notifications.service';
import { PaiementsModule } from '../paiements/paiements.module';
import { PaiementsService } from '../paiements/paiements.service';
import { ReservationsModule } from '../reservations/reservations.module';
import { ReservationsService } from '../reservations/reservations.service';

/**
 * Tâches automatiques, chaque minute. Un verrou PostgreSQL garantit qu'une seule
 * instance de l'API les exécute à la fois (utile si on lance plusieurs serveurs).
 */
@Injectable()
export class TachesService {
  private readonly logger = new Logger('Tâches');
  private enCours = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly reservations: ReservationsService,
    private readonly paiements: PaiementsService,
    private readonly caisse: CaisseService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Lancée chaque minute ; ignorée si l'exécution précédente n'est pas finie. */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'taches-minute' })
  async chaqueMinute() {
    if (process.env.TACHES_DESACTIVEES === 'true' || this.enCours) return;
    this.enCours = true;
    try {
      // Verrou lié à une transaction : il est relâché automatiquement à la fin, même en cas d'erreur.
      await this.prisma.$transaction(
        async (tx) => {
          const [{ verrou }] = await tx.$queryRaw<{ verrou: boolean }[]>`SELECT pg_try_advisory_xact_lock(424242) AS verrou`;
          if (verrou) await this.executer();
          else this.logger.debug('Une autre instance exécute déjà les tâches');
        },
        { timeout: 120_000, maxWait: 5_000 },
      );
    } catch (e) {
      this.logger.error('Tâches interrompues, nouvel essai dans une minute', (e as Error).stack);
    } finally {
      this.enCours = false;
    }
  }

  /** Exécute toutes les tâches dans l'ordre et renvoie le nombre d'éléments traités par chacune. */
  async executer() {
    const debut = Date.now();
    const bilan = {
      blocagesExpires: await this.reservations.expirerEnLigne(),
      transactionsExpirees: await this.paiements.expirerAnciennes(),
      annuleesSoldeImpaye: await this.reservations.annulerSoldesImpayes(),
      terminees: await this.reservations.terminerPassees(),
      caissesFermees: await this.caisse.fermerOubliees(),
      messagesEnvoyes: await this.notifications.envoyerEnAttente(),
      codesPurges: (await this.prisma.codeOtp.deleteMany({ where: { expireLe: { lt: ajouterHeures(new Date(), -24) } } })).count,
    };
    // Un log seulement s'il s'est passé quelque chose, sinon une ligne par minute pour rien.
    const faits = Object.entries(bilan).filter(([, n]) => n > 0);
    if (faits.length) this.logger.log(`${faits.map(([nom, n]) => `${nom}=${n}`).join(', ')} (${Date.now() - debut} ms)`);
    return bilan;
  }
}

@Module({ imports: [ReservationsModule, PaiementsModule, CaisseModule, NotificationsModule], providers: [TachesService], exports: [TachesService] })
export class TachesModule {}
