import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { MoyenPaiement, NatureEncaissement, Prisma, StatutReservation, StatutTransaction } from '@prisma/client';
import { AuditService } from '../../common/audit.service';
import { court, masquerTelephone } from '../../common/journalisation';
import { PrismaService } from '../../common/prisma.service';
import { normaliserTelephone } from '../../common/telephone';
import { ajouterMinutes } from '../../common/temps';
import { ComptesService } from '../caisse/comptes.service';
import { ReservationsService } from '../reservations/reservations.service';
import { FournisseurPaiement, FournisseurSimulateur } from './fournisseurs';

const OPERATEURS_MOBILE: MoyenPaiement[] = [MoyenPaiement.ORANGE_MONEY, MoyenPaiement.MOOV_MONEY, MoyenPaiement.WAVE];

/**
 * Paiements mobile money en ligne, avec un journal de chaque tentative
 * (logique reprise du journal OM marchand de Kaabu) :
 *  - une clé d'idempotence empêche de débiter deux fois pour la même demande ;
 *  - la confirmation vient de l'opérateur (notification signée), jamais du client ;
 *  - si la notification n'arrive pas, on peut réinterroger l'opérateur ;
 *  - une notification reçue deux fois n'est traitée qu'une fois.
 */
@Injectable()
export class PaiementsService {
  private readonly logger = new Logger(PaiementsService.name);
  private readonly fournisseurs = new Map<string, FournisseurPaiement>();
  readonly simulateur: FournisseurSimulateur | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly comptes: ComptesService,
    private readonly reservations: ReservationsService,
    private readonly audit: AuditService,
  ) {
    const secret = process.env.PAYMENT_WEBHOOK_SECRET || '';
    if (!secret) this.logger.warn('PAYMENT_WEBHOOK_SECRET absent : les notifications de paiement seront refusées');
    this.simulateur = process.env.PAYMENT_PROVIDER === 'simulator' ? new FournisseurSimulateur(secret) : null;
    if (this.simulateur) {
      this.fournisseurs.set(this.simulateur.nom, this.simulateur);
      this.logger.warn('Simulateur de paiement ACTIF : aucun argent réel, à désactiver en production');
    }
  }

  /** Fournisseur choisi par PAYMENT_PROVIDER. */
  private fournisseurActif(): FournisseurPaiement {
    const f = this.fournisseurs.get(process.env.PAYMENT_PROVIDER || '');
    if (!f) {
      this.logger.error('PAYMENT_PROVIDER absent ou inconnu : paiement en ligne impossible');
      throw new BadRequestException('Paiement en ligne indisponible pour le moment');
    }
    return f;
  }

  /** Envoie une demande de paiement du solde sur le téléphone du client. */
  async initier(reservationId: string, operateur: MoyenPaiement, telephoneBrut: string, cleIdempotence?: string) {
    if (!OPERATEURS_MOBILE.includes(operateur)) throw new BadRequestException('Choisissez Orange Money, Moov Money ou Wave');
    const telephone = normaliserTelephone(telephoneBrut);
    const fournisseur = this.fournisseurActif();

    if (cleIdempotence) {
      const deja = await this.prisma.transactionPaiement.findUnique({ where: { cleIdempotence } });
      if (deja) {
        this.logger.log(`Demande déjà reçue : transaction ${court(deja.id)} renvoyée sans nouveau débit`);
        return this.vuePublique(deja);
      }
    }

    const r = await this.prisma.reservation.findUnique({ where: { id: reservationId }, include: { occupation: true } });
    if (!r) throw new NotFoundException('Réservation introuvable');
    if (r.statut !== StatutReservation.EN_COURS_PAIEMENT) {
      throw new BadRequestException(r.statut === StatutReservation.ANNULEE ? 'Le délai de paiement est dépassé : refaites la réservation' : 'Cette réservation n’attend pas de paiement');
    }
    if (r.occupation?.expireLe && r.occupation.expireLe.getTime() < Date.now()) {
      throw new BadRequestException('Le délai de paiement est dépassé : refaites la réservation');
    }

    // Une demande encore en attente ? On la renvoie au lieu d'en créer une seconde.
    const enCours = await this.prisma.transactionPaiement.findFirst({
      where: { reservationId, statut: { in: [StatutTransaction.INITIEE, StatutTransaction.EN_ATTENTE] }, createdAt: { gt: ajouterMinutes(new Date(), -5) } },
      orderBy: { createdAt: 'desc' },
    });
    if (enCours) {
      this.logger.log(`Transaction ${court(enCours.id)} encore en attente pour ${r.reference} : pas de seconde demande`);
      return this.vuePublique(enCours);
    }

    const { soldeRestant } = await this.comptes.etat(this.prisma, reservationId);
    if (soldeRestant <= 0) throw new BadRequestException('Cette réservation est déjà payée');

    const transaction = await this.prisma.transactionPaiement.create({
      data: {
        cleIdempotence: cleIdempotence || `${reservationId}:${Date.now()}`,
        reservationId,
        operateur,
        fournisseur: fournisseur.nom,
        telephonePayeur: telephone,
        montant: soldeRestant,
        requete: { reference: r.reference, montant: soldeRestant, operateur, telephone },
      },
    });
    try {
      const rep = await fournisseur.initier({ reference: r.reference, montant: soldeRestant, telephone, operateur });
      const maj = await this.prisma.transactionPaiement.update({
        where: { id: transaction.id },
        data: { referenceOperateur: rep.referenceOperateur, statut: rep.statut, message: rep.message, reponse: rep.brut as Prisma.InputJsonValue },
      });
      this.logger.log(`Paiement ${court(transaction.id)} demandé : ${r.reference}, ${soldeRestant} FCFA, ${operateur}, ${masquerTelephone(telephone)}`);
      return this.vuePublique(maj);
    } catch (e) {
      const message = (e as Error).message || 'Opérateur injoignable';
      this.logger.error(`Demande ${court(transaction.id)} (${operateur}) refusée par l'opérateur : ${message}`);
      const maj = await this.prisma.transactionPaiement.update({ where: { id: transaction.id }, data: { statut: StatutTransaction.ECHEC, message } });
      return this.vuePublique(maj);
    }
  }

  /** Statut d'une transaction ; réinterroge l'opérateur si elle traîne. */
  async statut(transactionId: string) {
    let t = await this.prisma.transactionPaiement.findUnique({ where: { id: transactionId } });
    if (!t) throw new NotFoundException('Transaction introuvable');
    const derniere = t.derniereVerification?.getTime() ?? t.createdAt.getTime();
    if (t.statut === StatutTransaction.EN_ATTENTE && t.referenceOperateur && Date.now() - derniere > 30_000) {
      const f = this.fournisseurs.get(t.fournisseur);
      if (f) {
        const rep = await f.verifier(t.referenceOperateur);
        this.logger.log(`Transaction ${court(t.id)} sans notification, opérateur réinterrogé : ${rep.statut}`);
        t = await this.prisma.transactionPaiement.update({
          where: { id: t.id },
          data: { nbVerifications: { increment: 1 }, derniereVerification: new Date() },
        });
        if (rep.statut === StatutTransaction.SUCCES || rep.statut === StatutTransaction.ECHEC) {
          await this.traiter(t.referenceOperateur!, rep.statut, t.montant);
          t = await this.prisma.transactionPaiement.findUniqueOrThrow({ where: { id: t.id } });
        }
      }
    }
    return this.vuePublique(t);
  }

  /** Notification envoyée par l'opérateur. */
  async notification(nomFournisseur: string, corpsBrut: Buffer | undefined, signature: string | undefined, corps: any) {
    const f = this.fournisseurs.get(nomFournisseur);
    if (!f) throw new NotFoundException();
    if (!corpsBrut || !f.signatureValide(corpsBrut, signature)) {
      this.logger.warn(`Notification ${nomFournisseur} refusée : signature ${signature ? 'invalide' : 'absente'}`);
      await this.audit.tracer(null, { action: 'NOTIFICATION_PAIEMENT_REFUSEE', entite: 'TransactionPaiement', apres: { fournisseur: nomFournisseur } });
      throw new UnauthorizedException('Signature invalide');
    }
    const n = f.lireNotification(corps);
    this.logger.log(`Notification ${nomFournisseur} reçue : ${n.referenceOperateur}, ${n.statut}, ${n.montant} FCFA`);
    return this.traiter(n.referenceOperateur, n.statut, n.montant);
  }

  /** Traitement unique et atomique d'un résultat de paiement. */
  private async traiter(referenceOperateur: string, statut: StatutTransaction, montant: number) {
    return this.prisma.transaction(async (tx) => {
      // Verrou sur la ligne : deux notifications simultanées sont traitées l'une après l'autre.
      const lignes = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "transaction_paiement" WHERE "referenceOperateur" = ${referenceOperateur} FOR UPDATE`;
      if (!lignes.length) throw new NotFoundException('Transaction inconnue');
      const t = await tx.transactionPaiement.findUniqueOrThrow({ where: { id: lignes[0].id } });
      if (t.statut === StatutTransaction.SUCCES || t.statut === StatutTransaction.ECHEC) {
        this.logger.log(`Transaction ${court(t.id)} déjà traitée (${t.statut}) : résultat ${statut} ignoré`);
        return { statut: t.statut, dejaTraitee: true };
      }
      if (statut !== StatutTransaction.SUCCES) {
        await tx.transactionPaiement.update({ where: { id: t.id }, data: { statut: StatutTransaction.ECHEC, message: 'Paiement refusé ou annulé par le client' } });
        this.logger.log(`Transaction ${court(t.id)} refusée ou annulée par le client`);
        return { statut: StatutTransaction.ECHEC, dejaTraitee: false };
      }
      if (montant !== t.montant) {
        this.logger.error(`Transaction ${court(t.id)} : ${montant} FCFA reçus au lieu de ${t.montant}, à vérifier avec l'opérateur`);
        await tx.transactionPaiement.update({ where: { id: t.id }, data: { statut: StatutTransaction.ECHEC, message: `Montant incohérent : ${montant} reçu, ${t.montant} attendu` } });
        await this.audit.tracer(tx, { action: 'PAIEMENT_MONTANT_INCOHERENT', entite: 'TransactionPaiement', entiteId: t.id, apres: { montant, attendu: t.montant } });
        return { statut: StatutTransaction.ECHEC, dejaTraitee: false };
      }
      await tx.transactionPaiement.update({ where: { id: t.id }, data: { statut: StatutTransaction.SUCCES, message: 'Paiement confirmé par l’opérateur' } });
      const r = await tx.reservation.findUniqueOrThrow({ where: { id: t.reservationId }, select: { totalFige: true } });
      await this.comptes.enregistrer(tx, {
        reservationId: t.reservationId,
        nature: t.montant === r.totalFige ? NatureEncaissement.TOTAL : NatureEncaissement.SOLDE,
        moyen: t.operateur,
        montant: t.montant,
        transactionId: t.id,
        referenceExterne: referenceOperateur,
        telephonePayeur: t.telephonePayeur,
      });
      const resultat = await this.reservations.confirmerPaiementEnLigne(tx, t.reservationId);
      await this.audit.tracer(tx, { action: 'PAIEMENT_EN_LIGNE_CONFIRME', entite: 'Reservation', entiteId: t.reservationId, apres: { transaction: t.id, resultat } });
      if (resultat === 'A_REMBOURSER') this.logger.error(`Transaction ${court(t.id)} payée trop tard, créneau repris : ${t.montant} FCFA à rembourser`);
      else this.logger.log(`Transaction ${court(t.id)} confirmée : ${t.montant} FCFA, réservation ${resultat}`);
      return { statut: StatutTransaction.SUCCES, dejaTraitee: false, resultat };
    });
  }

  /** Développement uniquement : rejoue la notification qu'enverrait l'opérateur. */
  async simuler(transactionId: string, statut: 'SUCCES' | 'ECHEC') {
    if (!this.simulateur) throw new NotFoundException();
    const t = await this.prisma.transactionPaiement.findUnique({ where: { id: transactionId } });
    if (!t?.referenceOperateur) throw new NotFoundException('Transaction introuvable');
    const { corps, signature } = this.simulateur.notification(t.referenceOperateur, statut, t.montant);
    await this.notification(this.simulateur.nom, Buffer.from(corps), signature, JSON.parse(corps));
    return this.statut(transactionId);
  }

  /** Les demandes restées sans réponse plus de 30 min expirent. */
  async expirerAnciennes(): Promise<number> {
    const { count } = await this.prisma.transactionPaiement.updateMany({
      where: { statut: { in: [StatutTransaction.INITIEE, StatutTransaction.EN_ATTENTE] }, createdAt: { lt: ajouterMinutes(new Date(), -30) } },
      data: { statut: StatutTransaction.EXPIREE, message: 'Aucune confirmation de l’opérateur' },
    });
    return count;
  }

  /** Champs montrés au client : ni numéro, ni référence ou réponse de l'opérateur. */
  private vuePublique(t: { id: string; statut: StatutTransaction; montant: number; operateur: MoyenPaiement; message: string | null; reservationId: string }) {
    return {
      id: t.id,
      reservationId: t.reservationId,
      statut: t.statut,
      montant: t.montant,
      operateur: t.operateur,
      message: t.message,
      simulation: !!this.simulateur,
    };
  }
}
