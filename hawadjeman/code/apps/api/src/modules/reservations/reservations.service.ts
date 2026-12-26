import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  Canal,
  MoyenPaiement,
  NatureEncaissement,
  Prisma,
  StatutCaution,
  StatutFacture,
  StatutOccupation,
  StatutReservation,
  TypeLigne,
} from '@prisma/client';
import { AuditService } from '../../common/audit.service';
import { JetonPersonnel } from '../../common/auth';
import { estChevauchement } from '../../common/erreurs.filter';
import { NumerotationService } from '../../common/numerotation.service';
import { Parametres, ParametresService } from '../../common/parametres.service';
import { Db, PrismaService } from '../../common/prisma.service';
import { court } from '../../common/journalisation';
import { normaliserTelephone } from '../../common/telephone';
import { ajouterHeures, ajouterMinutes, bornesJour, fcfa, formatDateHeure } from '../../common/temps';
import { ComptesService } from '../caisse/comptes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PlanningService } from '../planning/planning.service';
import {
  AnnulationDto,
  ClientDto,
  CreerReservationDto,
  CreerReservationEnLigneDto,
  CreerReservationGuichetDto,
  DemandeReservationDto,
  EncaissementDto,
  RechercheReservationsDto,
  RemboursementDto,
  RemiseDto,
  RestitutionCautionDto,
} from './dto';
import { DemandePreparee, PreparationService } from './preparation.service';

const STATUTS_ACTIFS: StatutReservation[] = [
  StatutReservation.EN_COURS_PAIEMENT,
  StatutReservation.ATTENTE_VIREMENT,
  StatutReservation.ACOMPTE_VERSE,
  StatutReservation.CONFIRMEE,
];

export const INCLUDE_DETAIL = {
  client: true,
  typeEvenement: { select: { id: true, code: true, nom: true } },
  creneau: { select: { id: true, code: true, libelle: true } },
  zone: { select: { id: true, code: true, nom: true } },
  formuleDeco: { select: { id: true, nom: true } },
  lignes: { orderBy: { ordre: 'asc' } },
  occupation: true,
  prestataires: true,
  caution: true,
  encaissements: { orderBy: { encaisseLe: 'asc' }, include: { recu: true, encaissePar: { select: { nom: true } } } },
  facture: { include: { avoirs: true } },
  creePar: { select: { nom: true } },
} satisfies Prisma.ReservationInclude;

/**
 * Vie d'une réservation : devis, création, paiements, annulation, tâches automatiques.
 * Toute écriture se fait dans une transaction ; les actions sont tracées par AuditService.
 */
@Injectable()
export class ReservationsService {
  private readonly logger = new Logger(ReservationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parametres: ParametresService,
    private readonly preparation: PreparationService,
    private readonly planning: PlanningService,
    private readonly comptes: ComptesService,
    private readonly numeros: NumerotationService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ─────────────────────────────── Devis ───────────────────────────────

  /** Prix et disponibilité, sans rien enregistrer. En ligne, le paiement est intégral. */
  async devis(d: DemandeReservationDto, canal: Canal) {
    const p = await this.parametres.lire();
    const prep = await this.preparation.preparer(this.prisma, d, p, {
      acomptePourcentage: canal === Canal.EN_LIGNE ? 100 : p.acomptePourcentage,
    });
    return this.resumeDevis(prep);
  }

  /** Partie du calcul montrée à l'écran. */
  private resumeDevis(prep: DemandePreparee) {
    return {
      disponible: prep.conflits.length === 0,
      conflits: prep.conflits,
      debut: prep.debut,
      fin: prep.fin,
      finStandard: prep.finStandard,
      finBlocage: prep.type.bloqueZone ? prep.finBlocage : null,
      heuresSup: prep.calcul.heuresSup,
      lignes: prep.calcul.lignes,
      total: prep.calcul.total,
      acompteMinimum: prep.calcul.acompteMinimum,
      dateLimiteSolde: prep.soldeImmediat ? null : prep.dateLimiteSolde,
      soldeImmediat: prep.soldeImmediat,
      caution: prep.calcul.caution,
    };
  }

  // ─────────────────────────────── Création ───────────────────────────────

  /** RG-41 : client identifié par téléphone, avec ses annulations passées. */
  async ficheClient(telephoneBrut: string) {
    const telephone = normaliserTelephone(telephoneBrut);
    const p = await this.parametres.lire();
    const client = await this.prisma.client.findUnique({
      where: { telephone },
      include: {
        reservations: {
          orderBy: { debut: 'desc' },
          take: 10,
          select: { id: true, reference: true, debut: true, statut: true, totalFige: true, typeEvenement: { select: { nom: true } }, zone: { select: { nom: true } } },
        },
      },
    });
    if (!client) return { telephone, client: null, alerte: null };
    return {
      telephone,
      client,
      alerte:
        client.nbAnnulations >= p.seuilAnnulationsAlerte
          ? `Attention : ${client.nbAnnulations} annulation(s) pour ce client${p.exigerTotalClientARisque ? ' — paiement à 100 % exigé' : ''}`
          : null,
    };
  }

  /** Crée le client, ou met à jour celui qui a déjà ce numéro. */
  private async enregistrerClient(tx: Prisma.TransactionClient, c: ClientDto) {
    const telephone = normaliserTelephone(c.telephone);
    return tx.client.upsert({
      where: { telephone },
      update: { nom: c.nom.trim(), prenom: c.prenom.trim(), ...(c.email ? { email: c.email.trim() } : {}) },
      create: { telephone, nom: c.nom.trim(), prenom: c.prenom.trim(), email: c.email?.trim() || null },
    });
  }

  /** Écrit la réservation, ses lignes, son blocage de zone, ses prestataires et sa caution. */
  private async ecrire(
    tx: Prisma.TransactionClient,
    dto: CreerReservationDto,
    prep: DemandePreparee,
    p: Parametres,
    opts: {
      canal: Canal;
      statut: StatutReservation;
      occupation: { statut: StatutOccupation; expireLe: Date | null };
      creeParId: string | null;
    },
  ) {
    const client = await this.enregistrerClient(tx, dto.client);
    const cgu = await tx.conditionsGenerales.findFirst({ orderBy: { version: 'desc' } });
    if (!cgu) throw new BadRequestException('Conditions générales non configurées');

    const reservation = await tx.reservation.create({
      data: {
        reference: await this.numeros.suivant(tx, 'RES'),
        clientId: client.id,
        typeEvenementId: prep.type.id,
        creneauId: prep.creneau?.id ?? null,
        zoneId: prep.zone?.id ?? null,
        formuleDecoId: prep.formuleDeco?.id ?? null,
        libelleEvenement: dto.libelleEvenement?.trim() || null,
        debut: prep.debut,
        finPrevue: prep.fin,
        finStandard: prep.finStandard,
        heuresSup: prep.calcul.heuresSup,
        nbPersonnes: dto.nbPersonnes,
        droitImage: dto.droitImage,
        cguVersion: cgu.version,
        cguAccepteesLe: new Date(),
        canal: opts.canal,
        statut: opts.statut,
        totalFige: prep.calcul.total,
        acompteMinimum: prep.calcul.acompteMinimum,
        dateLimiteSolde: prep.soldeImmediat ? prep.debut : prep.dateLimiteSolde,
        notes: dto.notes?.trim() ?? '',
        creeParId: opts.creeParId,
        lignes: { create: prep.calcul.lignes.map((l, i) => ({ ...l, ordre: i })) },
        prestataires: { create: (dto.prestataires ?? []).map((x) => ({ ...x, nom: x.nom.trim(), telephone: x.telephone.trim() })) },
        ...(prep.calcul.caution > 0 ? { caution: { create: { montant: prep.calcul.caution } } } : {}),
      },
    });

    if (prep.zone && prep.type.bloqueZone) {
      // Avant de prendre le créneau, on libère les blocages expirés de cette zone.
      await this.planning.verrouillerPlanning(tx);
      await this.planning.libererBlocagesExpires(tx, prep.zone.id);
      const conflits = await this.planning.conflits(tx, prep.zone.id, prep.debut, prep.fin, prep.finBlocage);
      if (conflits.length) this.preparation.exigerDisponible({ ...prep, conflits });
      // La contrainte PostgreSQL reste la garantie finale si deux personnes valident en même temps.
      await tx.occupation.create({
        data: {
          reservationId: reservation.id,
          zoneId: prep.zone.id,
          debut: prep.debut,
          finBlocage: prep.finBlocage,
          statut: opts.occupation.statut,
          expireLe: opts.occupation.expireLe,
        },
      });
    }
    return { reservation, client, p };
  }

  /** Réservation au guichet : acompte d'au moins 50 % (ou totalité) encaissé immédiatement. */
  async creerGuichet(dto: CreerReservationGuichetDto, utilisateur: JetonPersonnel) {
    const p = await this.parametres.lire();
    const fiche = await this.ficheClient(dto.client.telephone);
    const exigerTotal = p.exigerTotalClientARisque && fiche.client && fiche.client.nbAnnulations >= p.seuilAnnulationsAlerte;

    try {
      return await this.prisma.transaction(async (tx) => {
        const session = await this.comptes.sessionOuverte(tx, utilisateur.sub);
        const prep = await this.preparation.preparer(tx, dto, p, { acomptePourcentage: exigerTotal ? 100 : p.acomptePourcentage });
        this.preparation.exigerDisponible(prep);

        const { total, acompteMinimum, caution } = prep.calcul;
        if (dto.paiement.montant > total) throw new BadRequestException(`Le montant dépasse le total (${fcfa(total)})`);
        if (dto.paiement.montant < acompteMinimum) {
          throw new BadRequestException(
            prep.soldeImmediat
              ? `Événement dans moins de ${p.delaiSoldeJours} jours : paiement intégral exigé (${fcfa(total)})`
              : exigerTotal
              ? `Client signalé : paiement intégral exigé (${fcfa(total)})`
              : `Acompte insuffisant : minimum ${p.acomptePourcentage} %, soit ${fcfa(acompteMinimum)}`,
          );
        }
        const paye = dto.paiement.montant === total;

        const { reservation, client } = await this.ecrire(tx, dto, prep, p, {
          canal: Canal.GUICHET,
          statut: paye ? StatutReservation.CONFIRMEE : StatutReservation.ACOMPTE_VERSE,
          occupation: { statut: StatutOccupation.FERME, expireLe: null },
          creeParId: utilisateur.sub,
        });

        await this.comptes.enregistrer(tx, {
          reservationId: reservation.id,
          nature: paye ? NatureEncaissement.TOTAL : NatureEncaissement.ACOMPTE,
          moyen: dto.paiement.moyen,
          montant: dto.paiement.montant,
          referenceExterne: dto.paiement.referenceExterne,
          telephonePayeur: dto.paiement.telephonePayeur,
          sessionId: session.id,
          encaisseParId: utilisateur.sub,
        });

        if (caution > 0 && dto.paiementCaution) {
          await this.comptes.enregistrer(tx, {
            reservationId: reservation.id,
            nature: NatureEncaissement.CAUTION,
            moyen: dto.paiementCaution.moyen,
            montant: caution,
            referenceExterne: dto.paiementCaution.referenceExterne,
            telephonePayeur: dto.paiementCaution.telephonePayeur,
            sessionId: session.id,
            encaisseParId: utilisateur.sub,
          });
          await tx.caution.update({ where: { reservationId: reservation.id }, data: { statut: StatutCaution.ENCAISSEE, encaisseeLe: new Date() } });
        }

        await this.comptes.emettreFacture(tx, reservation.id);
        await tx.client.update({ where: { id: client.id }, data: { nbReservations: { increment: 1 } } });
        await this.planifierMessages(tx, reservation.id, p);
        await this.audit.tracer(tx, { utilisateurId: utilisateur.sub, action: 'CREATION_RESERVATION_GUICHET', entite: 'Reservation', entiteId: reservation.id, apres: { reference: reservation.reference, total, paye: dto.paiement.montant } });
        return this.detail(reservation.id, tx);
      });
    } catch (e) {
      throw this.traduireConflit(e);
    }
  }

  /**
   * Réservation en ligne : paiement intégral obligatoire (RG Cas 3).
   * Le créneau est retenu 15 min pour un paiement mobile money, 48 h pour un virement.
   */
  async creerEnLigne(dto: CreerReservationEnLigneDto) {
    const p = await this.parametres.lire();
    try {
      return await this.prisma.transaction(async (tx) => {
        const prep = await this.preparation.preparer(tx, dto, p, { acomptePourcentage: 100 });
        this.preparation.exigerDisponible(prep);
        const virement = dto.mode === 'VIREMENT';
        const expireLe = virement ? ajouterHeures(new Date(), p.blocageVirementHeures) : ajouterMinutes(new Date(), p.blocageEnLigneMinutes);
        const { reservation } = await this.ecrire(tx, dto, prep, p, {
          canal: Canal.EN_LIGNE,
          statut: virement ? StatutReservation.ATTENTE_VIREMENT : StatutReservation.EN_COURS_PAIEMENT,
          occupation: { statut: StatutOccupation.BLOCAGE_TEMPORAIRE, expireLe },
          creeParId: null,
        });
        await this.audit.tracer(tx, { action: 'CREATION_RESERVATION_EN_LIGNE', entite: 'Reservation', entiteId: reservation.id, apres: { reference: reservation.reference, mode: dto.mode } });
        return { id: reservation.id, reference: reservation.reference, statut: reservation.statut, total: reservation.totalFige, caution: prep.calcul.caution, expireLe };
      });
    } catch (e) {
      throw this.traduireConflit(e);
    }
  }

  /** Transforme l'erreur PostgreSQL de chevauchement en message lisible. */
  private traduireConflit(e: unknown) {
    if (estChevauchement(e)) {
      this.logger.warn('Deux demandes simultanées sur le même créneau : la seconde est refusée');
      return new ConflictException('Ce créneau vient d’être pris sur cette zone. Choisissez un autre horaire.');
    }
    return e;
  }

  // ─────────────────────────────── Paiements ───────────────────────────────

  /**
   * Confirme une réservation en ligne payée (mobile money ou virement).
   * Si le blocage avait expiré entre-temps, on tente de reprendre le créneau ;
   * s'il a été pris par quelqu'un d'autre, la réservation reste annulée et doit être remboursée.
   */
  async confirmerPaiementEnLigne(tx: Prisma.TransactionClient, reservationId: string): Promise<'CONFIRMEE' | 'A_REMBOURSER' | 'DEJA'> {
    const r = await tx.reservation.findUniqueOrThrow({ where: { id: reservationId }, include: { occupation: true, typeEvenement: true } });
    const etat = await this.comptes.etat(tx, reservationId);
    if (r.statut === StatutReservation.CONFIRMEE || r.statut === StatutReservation.TERMINEE) return 'DEJA';
    if (etat.soldeRestant > 0) {
      if (r.statut !== StatutReservation.ANNULEE) await tx.reservation.update({ where: { id: r.id }, data: { statut: StatutReservation.ACOMPTE_VERSE } });
      return 'DEJA';
    }

    if (r.occupation && r.occupation.statut !== StatutOccupation.FERME) {
      if (r.occupation.statut === StatutOccupation.LIBEREE) {
        await this.planning.verrouillerPlanning(tx);
        const conflits = await this.planning.conflits(tx, r.occupation.zoneId, r.occupation.debut, r.finPrevue, r.occupation.finBlocage, r.id);
        if (conflits.length) {
          await tx.reservation.update({
            where: { id: r.id },
            data: { statut: StatutReservation.ANNULEE, motifAnnulation: 'Paiement reçu après expiration du délai, créneau déjà repris : à rembourser' },
          });
          this.logger.error(`${r.reference} : paiement reçu trop tard, créneau repris, à rembourser`);
          await this.audit.tracer(tx, { action: 'PAIEMENT_TARDIF_A_REMBOURSER', entite: 'Reservation', entiteId: r.id });
          return 'A_REMBOURSER';
        }
      }
      await tx.occupation.update({ where: { id: r.occupation.id }, data: { statut: StatutOccupation.FERME, expireLe: null } });
    }

    await tx.reservation.update({ where: { id: r.id }, data: { statut: StatutReservation.CONFIRMEE, motifAnnulation: null, annuleeLe: null } });
    await tx.client.update({ where: { id: r.clientId }, data: { nbReservations: { increment: 1 } } });
    await this.comptes.emettreFacture(tx, r.id);
    await this.planifierMessages(tx, r.id, await this.parametres.lire(tx));
    this.logger.log(`${r.reference} confirmée`);
    return 'CONFIRMEE';
  }

  /** Encaissement au guichet : solde, totalité (virement reçu) ou caution. */
  async encaisser(id: string, dto: EncaissementDto, utilisateur: JetonPersonnel) {
    return this.prisma.transaction(async (tx) => {
      const session = await this.comptes.sessionOuverte(tx, utilisateur.sub);
      const r = await this.verrouiller(tx, id);
      const etat = await this.comptes.etat(tx, id);

      if (dto.nature === NatureEncaissement.CAUTION) {
        const caution = await tx.caution.findUnique({ where: { reservationId: id } });
        if (!caution) throw new BadRequestException('Aucune caution pour cette réservation');
        if (caution.statut !== StatutCaution.DUE) throw new BadRequestException('La caution a déjà été encaissée');
        if (dto.montant !== caution.montant) throw new BadRequestException(`La caution est de ${fcfa(caution.montant)}`);
        await this.comptes.enregistrer(tx, { reservationId: id, nature: dto.nature, moyen: dto.moyen, montant: dto.montant, referenceExterne: dto.referenceExterne, telephonePayeur: dto.telephonePayeur, commentaire: dto.commentaire, sessionId: session.id, encaisseParId: utilisateur.sub });
        await tx.caution.update({ where: { reservationId: id }, data: { statut: StatutCaution.ENCAISSEE, encaisseeLe: new Date() } });
      } else {
        const accepte: StatutReservation[] = [StatutReservation.ACOMPTE_VERSE, StatutReservation.ATTENTE_VIREMENT, StatutReservation.EN_COURS_PAIEMENT];
        if (!accepte.includes(r.statut)) throw new BadRequestException(`Réservation ${this.libelleStatut(r.statut)} : aucun solde à encaisser`);
        if (dto.montant > etat.soldeRestant) throw new BadRequestException(`Le reste à payer est de ${fcfa(etat.soldeRestant)}`);
        const enLigneNonPayee = r.statut !== StatutReservation.ACOMPTE_VERSE;
        if (enLigneNonPayee && dto.montant !== etat.soldeRestant) {
          throw new BadRequestException(`Réservation en ligne : le paiement doit être intégral (${fcfa(etat.soldeRestant)})`);
        }
        const nature = dto.montant === r.totalFige ? NatureEncaissement.TOTAL : NatureEncaissement.SOLDE;
        await this.comptes.enregistrer(tx, { reservationId: id, nature, moyen: dto.moyen, montant: dto.montant, referenceExterne: dto.referenceExterne, telephonePayeur: dto.telephonePayeur, commentaire: dto.commentaire, sessionId: session.id, encaisseParId: utilisateur.sub });
        if (enLigneNonPayee) {
          const resultat = await this.confirmerPaiementEnLigne(tx, id);
          if (resultat === 'A_REMBOURSER') throw new ConflictException('Le créneau a été repris entre-temps : encaissement refusé');
        } else if (dto.montant === etat.soldeRestant) {
          await tx.reservation.update({ where: { id }, data: { statut: StatutReservation.CONFIRMEE } });
          await this.notifications.annulerPrevues(tx, id, ['RAPPEL_SOLDE']);
        }
      }
      await this.audit.tracer(tx, { utilisateurId: utilisateur.sub, action: `ENCAISSEMENT_${dto.nature}`, entite: 'Reservation', entiteId: id, apres: dto });
      return this.detail(id, tx);
    });
  }

  /** Restitution de la caution après état des lieux (RG-51). */
  async restituerCaution(id: string, dto: RestitutionCautionDto, utilisateur: JetonPersonnel) {
    return this.prisma.transaction(async (tx) => {
      const session = await this.comptes.sessionOuverte(tx, utilisateur.sub);
      await this.verrouiller(tx, id);
      const caution = await tx.caution.findUnique({ where: { reservationId: id } });
      if (!caution || caution.statut !== StatutCaution.ENCAISSEE) throw new BadRequestException('Aucune caution encaissée à restituer');
      if (dto.montantRetenu > caution.montant) throw new BadRequestException('Le montant retenu dépasse la caution');
      if (dto.montantRetenu > 0 && !dto.motif?.trim()) throw new BadRequestException('Indiquez le motif de la retenue');
      const aRendre = caution.montant - dto.montantRetenu;
      if (aRendre > 0) {
        await this.comptes.enregistrer(tx, {
          reservationId: id, nature: NatureEncaissement.RESTITUTION_CAUTION, moyen: dto.moyen, montant: -aRendre,
          referenceExterne: dto.moyen === MoyenPaiement.ESPECES ? null : 'restitution', commentaire: dto.motif, sessionId: session.id, encaisseParId: utilisateur.sub,
        });
      }
      const statut = dto.montantRetenu === 0 ? StatutCaution.RESTITUEE : aRendre === 0 ? StatutCaution.RETENUE_TOTALE : StatutCaution.RETENUE_PARTIELLE;
      await tx.caution.update({ where: { id: caution.id }, data: { statut, montantRetenu: dto.montantRetenu, motifRetenue: dto.motif?.trim() || null, clotureeLe: new Date() } });
      await this.audit.tracer(tx, { utilisateurId: utilisateur.sub, action: 'RESTITUTION_CAUTION', entite: 'Reservation', entiteId: id, apres: { ...dto, aRendre } });
      return this.detail(id, tx);
    });
  }

  // ─────────────────────────────── Administration ───────────────────────────────

  /** Annulation décidée par l'administrateur. */
  async annuler(id: string, dto: AnnulationDto, utilisateurId: string | null) {
    return this.prisma.transaction(async (tx) => {
      const r = await this.verrouiller(tx, id);
      await this.annulerDansTransaction(tx, r.id, dto.motif, dto.compterPourClient, utilisateurId);
      return this.detail(id, tx);
    });
  }

  /** Annule, libère le créneau, émet l'avoir et prévient le client. Partagé avec la tâche automatique. */
  async annulerDansTransaction(tx: Prisma.TransactionClient, id: string, motif: string, compterPourClient: boolean, utilisateurId: string | null) {
    const r = await tx.reservation.findUniqueOrThrow({ where: { id }, include: { facture: true } });
    if (r.statut === StatutReservation.ANNULEE || r.statut === StatutReservation.TERMINEE) {
      throw new BadRequestException(`Réservation déjà ${this.libelleStatut(r.statut)}`);
    }
    const etat = await this.comptes.etat(tx, id);
    await tx.reservation.update({ where: { id }, data: { statut: StatutReservation.ANNULEE, motifAnnulation: motif, annuleeLe: new Date() } });
    await tx.occupation.updateMany({ where: { reservationId: id }, data: { statut: StatutOccupation.LIBEREE } });
    await this.notifications.annulerPrevues(tx, id);
    if (r.facture) {
      // L'acompte encaissé reste dû (RG-31) ; la partie non payée est annulée par un avoir.
      await this.comptes.emettreAvoir(tx, r.facture.numero, r.totalFige - etat.montantPaye, `Annulation : ${motif}`);
      if (etat.montantPaye <= 0) await tx.facture.update({ where: { numero: r.facture.numero }, data: { statut: StatutFacture.ANNULEE } });
    }
    if (compterPourClient) await tx.client.update({ where: { id: r.clientId }, data: { nbAnnulations: { increment: 1 } } });
    await this.notifications.planifier(tx, {
      clientId: r.clientId, reservationId: id, modele: 'ANNULATION',
      message: `HAWA DJEMAN : votre réservation ${r.reference} du ${formatDateHeure(r.debut)} est annulée. Motif : ${motif}.`,
    });
    await this.audit.tracer(tx, { utilisateurId, action: 'ANNULATION', entite: 'Reservation', entiteId: id, avant: { statut: r.statut }, apres: { motif, compterPourClient } });
  }

  /** Rend tout ou partie de la somme payée, depuis la caisse ouverte de l'utilisateur. */
  async rembourser(id: string, dto: RemboursementDto, utilisateur: JetonPersonnel) {
    return this.prisma.transaction(async (tx) => {
      const session = await this.comptes.sessionOuverte(tx, utilisateur.sub);
      const r = await this.verrouiller(tx, id);
      const etat = await this.comptes.etat(tx, id);
      if (dto.montant > etat.montantPaye) throw new BadRequestException(`Le client a payé ${fcfa(etat.montantPaye)} au total`);
      await this.comptes.enregistrer(tx, {
        reservationId: id, nature: NatureEncaissement.REMBOURSEMENT, moyen: dto.moyen, montant: -dto.montant,
        referenceExterne: dto.moyen === MoyenPaiement.ESPECES ? null : 'remboursement', commentaire: dto.motif, sessionId: session.id, encaisseParId: utilisateur.sub,
      });
      const facture = await tx.facture.findUnique({ where: { reservationId: id } });
      if (facture) await this.comptes.emettreAvoir(tx, facture.numero, dto.montant, `Remboursement : ${dto.motif}`);
      await this.audit.tracer(tx, { utilisateurId: utilisateur.sub, action: 'REMBOURSEMENT', entite: 'Reservation', entiteId: r.id, apres: dto });
      return this.detail(id, tx);
    });
  }

  /** Accorde une remise : ligne négative, nouveau total et avoir si la facture existe. */
  async remise(id: string, dto: RemiseDto, utilisateur: JetonPersonnel) {
    return this.prisma.transaction(async (tx) => {
      const r = await this.verrouiller(tx, id);
      if (!STATUTS_ACTIFS.includes(r.statut)) throw new BadRequestException('Remise impossible sur une réservation terminée ou annulée');
      const etat = await this.comptes.etat(tx, id);
      if (dto.montant > etat.soldeRestant) throw new BadRequestException(`La remise ne peut pas dépasser le reste à payer (${fcfa(etat.soldeRestant)})`);
      const nbLignes = await tx.ligneReservation.count({ where: { reservationId: id } });
      await tx.ligneReservation.create({
        data: { reservationId: id, type: TypeLigne.REMISE, libelle: `Remise : ${dto.motif}`, quantite: 1, prixUnitaire: -dto.montant, montant: -dto.montant, ordre: nbLignes },
      });
      const nouveauTotal = r.totalFige - dto.montant;
      await tx.reservation.update({ where: { id }, data: { totalFige: nouveauTotal } });
      const facture = await tx.facture.findUnique({ where: { reservationId: id } });
      if (facture) await this.comptes.emettreAvoir(tx, facture.numero, dto.montant, `Remise : ${dto.motif}`);
      if (nouveauTotal - etat.montantPaye <= 0 && r.statut === StatutReservation.ACOMPTE_VERSE) {
        await tx.reservation.update({ where: { id }, data: { statut: StatutReservation.CONFIRMEE } });
      }
      await this.audit.tracer(tx, { utilisateurId: utilisateur.sub, action: 'REMISE', entite: 'Reservation', entiteId: id, avant: { total: r.totalFige }, apres: { total: nouveauTotal, motif: dto.motif } });
      return this.detail(id, tx);
    });
  }

  // ─────────────────────────────── Lecture ───────────────────────────────

  /** Réservation complète avec l'état de ses paiements. */
  async detail(id: string, db: Db = this.prisma) {
    const r = await db.reservation.findUnique({ where: { id }, include: INCLUDE_DETAIL });
    if (!r) throw new NotFoundException('Réservation introuvable');
    const etat = await this.comptes.etat(db, id);
    return { ...r, ...etat };
  }

  /** Recherche par dates, statut, référence, facture, nom ou téléphone (200 résultats au maximum). */
  async liste(f: RechercheReservationsDto, extra: Prisma.ReservationWhereInput = {}, limite = 200) {
    const where: Prisma.ReservationWhereInput = { ...extra };
    if (f.du || f.au) {
      where.debut = {
        ...(f.du ? { gte: bornesJour(f.du).debut } : {}),
        ...(f.au ? { lt: bornesJour(f.au).fin } : {}),
      };
    }
    if (f.statut && f.statut in StatutReservation) where.statut = f.statut as StatutReservation;
    const q = f.q?.trim();
    if (q) {
      const chiffres = q.replace(/\D/g, '');
      where.OR = [
        { reference: { contains: q, mode: 'insensitive' } },
        { facture: { numero: { contains: q, mode: 'insensitive' } } },
        { client: { nom: { contains: q, mode: 'insensitive' } } },
        { client: { prenom: { contains: q, mode: 'insensitive' } } },
        ...(chiffres.length >= 4 ? [{ client: { telephone: { contains: chiffres } } }] : []),
      ];
    }
    const reservations = await this.prisma.reservation.findMany({
      where,
      orderBy: { debut: 'asc' },
      take: limite,
      include: {
        client: { select: { nom: true, prenom: true, telephone: true, nbAnnulations: true } },
        typeEvenement: { select: { nom: true } },
        creneau: { select: { libelle: true } },
        zone: { select: { nom: true } },
        facture: { select: { numero: true } },
        caution: { select: { statut: true, montant: true } },
      },
    });
    const paiements = await this.prisma.encaissement.groupBy({
      by: ['reservationId'],
      where: { reservationId: { in: reservations.map((r) => r.id) }, nature: { in: ['ACOMPTE', 'SOLDE', 'TOTAL', 'REMBOURSEMENT'] } },
      _sum: { montant: true },
    });
    const paye = new Map(paiements.map((p) => [p.reservationId, p._sum.montant ?? 0]));
    return reservations.map((r) => {
      const montantPaye = paye.get(r.id) ?? 0;
      return { ...r, montantPaye, soldeRestant: r.statut === 'ANNULEE' ? 0 : Math.max(0, r.totalFige - montantPaye) };
    });
  }

  /**
   * La liste filtrée, complétée de ce qu'il faut pour la fiche de suivi :
   * décoration, options (avec leur code), prestataires externes et notes.
   */
  async pourExport(f: RechercheReservationsDto, limite = 5_000) {
    const lignes = await this.liste(f, {}, limite);
    const [details, options] = await Promise.all([
      this.prisma.reservation.findMany({
        where: { id: { in: lignes.map((r) => r.id) } },
        select: {
          id: true,
          notes: true,
          formuleDeco: { select: { nom: true } },
          lignes: { where: { type: { in: ['OPTION', 'DECORATION'] } }, orderBy: { ordre: 'asc' }, select: { type: true, libelle: true, quantite: true } },
          prestataires: { select: { type: true, nom: true, telephone: true } },
        },
      }),
      this.prisma.optionPrestation.findMany({ select: { code: true, nom: true } }),
    ]);
    const parId = new Map(details.map((d) => [d.id, d]));
    // Une ligne d'option garde son libellé (« Pause déjeuner », « X (sur devis) ») : on retrouve son code.
    const codeDe = (libelle: string) => options.find((o) => libelle === o.nom || libelle.startsWith(`${o.nom} (`))?.code ?? null;
    return lignes.map((r) => {
      const d = parId.get(r.id);
      return {
        ...r,
        notes: d?.notes ?? '',
        formuleDeco: d?.formuleDeco ?? null,
        prestations: (d?.lignes ?? []).map((l) => ({ ...l, code: l.type === 'OPTION' ? codeDe(l.libelle) : null })),
        prestataires: d?.prestataires ?? [],
      };
    });
  }

  /** Réservations avec un solde dû ou une caution non encaissée, les plus proches d'abord. */
  async aPercevoir() {
    const lignes = await this.liste(
      {},
      {
        AND: [
          {
            OR: [
              { statut: { in: STATUTS_ACTIFS } },
              { statut: StatutReservation.TERMINEE, caution: { statut: StatutCaution.ENCAISSEE } },
            ],
          },
        ],
      },
    );
    return lignes
      .filter((r) => r.soldeRestant > 0 || r.caution?.statut === 'DUE' || r.caution?.statut === 'ENCAISSEE')
      .map((r) => ({ ...r, joursRestants: Math.floor((r.debut.getTime() - Date.now()) / 86_400_000) }));
  }

  // ─────────────────────────────── Tâches automatiques ───────────────────────────────

  /** RG-30 : une réservation non soldée à l'heure de début est annulée automatiquement. */
  async annulerSoldesImpayes(): Promise<number> {
    const echues = await this.prisma.reservation.findMany({
      where: { statut: StatutReservation.ACOMPTE_VERSE, dateLimiteSolde: { lte: new Date() } },
      select: { id: true },
    });
    let n = 0;
    for (const { id } of echues) {
      await this.prisma.transaction(async (tx) => {
        const r = await this.verrouiller(tx, id);
        if (r.statut !== StatutReservation.ACOMPTE_VERSE) return;
        const etat = await this.comptes.etat(tx, id);
        if (etat.soldeRestant <= 0) {
          await tx.reservation.update({ where: { id }, data: { statut: StatutReservation.CONFIRMEE } });
          return;
        }
        this.logger.warn(`${r.reference} annulée : il restait ${etat.soldeRestant} FCFA à payer`);
        await this.annulerDansTransaction(tx, id, 'Solde non réglé à la date limite', true, null);
        n++;
      });
    }
    return n;
  }

  /** Réservations en ligne abandonnées (paiement ou virement jamais reçu). */
  async expirerEnLigne(): Promise<number> {
    const p = await this.parametres.lire();
    const libere = await this.prisma.transaction((tx) => this.planning.libererBlocagesExpires(tx));
    // Shootings en ligne (sans blocage de zone) abandonnés.
    const { count } = await this.prisma.reservation.updateMany({
      where: {
        occupation: null,
        OR: [
          { statut: StatutReservation.EN_COURS_PAIEMENT, createdAt: { lt: ajouterMinutes(new Date(), -p.blocageEnLigneMinutes) } },
          { statut: StatutReservation.ATTENTE_VIREMENT, createdAt: { lt: ajouterHeures(new Date(), -p.blocageVirementHeures) } },
        ],
      },
      data: { statut: StatutReservation.ANNULEE, motifAnnulation: 'Délai de paiement dépassé', annuleeLe: new Date() },
    });
    if (count) this.logger.log(`${count} réservation(s) sans espace expirée(s) faute de paiement`);
    return libere + count;
  }

  /** Passe en TERMINEE les réservations confirmées dont l'événement est fini. */
  async terminerPassees(): Promise<number> {
    const { count } = await this.prisma.reservation.updateMany({
      where: { statut: StatutReservation.CONFIRMEE, finPrevue: { lt: new Date() } },
      data: { statut: StatutReservation.TERMINEE },
    });
    return count;
  }

  // ─────────────────────────────── Outils ───────────────────────────────

  /** Verrouille la ligne de la réservation jusqu'à la fin de la transaction (pas de double encaissement). */
  private async verrouiller(tx: Prisma.TransactionClient, id: string) {
    const lignes = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "reservation" WHERE "id" = ${id}::uuid FOR UPDATE`;
    if (!lignes.length) throw new NotFoundException('Réservation introuvable');
    return tx.reservation.findUniqueOrThrow({ where: { id } });
  }

  /** Met en file la confirmation, les rappels de solde (réglables) et le rappel de la veille. */
  private async planifierMessages(tx: Prisma.TransactionClient, reservationId: string, p: Parametres) {
    const r = await tx.reservation.findUniqueOrThrow({ where: { id: reservationId }, include: { zone: true, typeEvenement: true } });
    const etat = await this.comptes.etat(tx, reservationId);
    const lieu = r.zone ? ` (${r.zone.nom})` : '';
    const reste = etat.soldeRestant > 0 ? ` Reste à payer : ${fcfa(etat.soldeRestant)} au plus tard le ${formatDateHeure(r.dateLimiteSolde)}.` : '';
    await this.notifications.planifier(tx, {
      clientId: r.clientId, reservationId, modele: 'CONFIRMATION',
      message: `HAWA DJEMAN : réservation ${r.reference} confirmée — ${r.typeEvenement.nom}${lieu} le ${formatDateHeure(r.debut)}. Payé : ${fcfa(etat.montantPaye)}.${reste}`,
    });
    const maintenant = Date.now();
    if (etat.soldeRestant > 0) {
      for (const jours of p.rappelsSoldeJours) {
        const quand = ajouterHeures(r.dateLimiteSolde, -24 * jours);
        if (quand.getTime() > maintenant) {
          await this.notifications.planifier(tx, {
            clientId: r.clientId, reservationId, modele: 'RAPPEL_SOLDE', prevueLe: quand,
            message: `HAWA DJEMAN : rappel, il reste ${fcfa(etat.soldeRestant)} à régler pour votre réservation ${r.reference} du ${formatDateHeure(r.debut)}. Sans paiement au plus tard le ${formatDateHeure(r.dateLimiteSolde)}, elle sera annulée.`,
          });
        }
      }
    }
    const veille = ajouterHeures(r.debut, -24);
    if (veille.getTime() > maintenant) {
      await this.notifications.planifier(tx, {
        clientId: r.clientId, reservationId, modele: 'RAPPEL_EVENEMENT', prevueLe: veille,
        message: `HAWA DJEMAN : nous vous attendons demain, ${formatDateHeure(r.debut)}${lieu}. Réservation ${r.reference}.`,
      });
    }
  }

  /** Statut en français, pour les messages d'erreur. */
  libelleStatut(s: StatutReservation): string {
    return {
      EN_COURS_PAIEMENT: 'en cours de paiement',
      ATTENTE_VIREMENT: 'en attente de virement',
      ACOMPTE_VERSE: 'avec acompte versé',
      CONFIRMEE: 'confirmée',
      TERMINEE: 'terminée',
      ANNULEE: 'annulée',
    }[s];
  }
}
