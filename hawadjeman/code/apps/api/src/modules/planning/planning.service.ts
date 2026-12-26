import { Injectable, Logger } from '@nestjs/common';
import { Prisma, StatutOccupation, StatutReservation } from '@prisma/client';
import { court } from '../../common/journalisation';
import { Db, PrismaService } from '../../common/prisma.service';
import { bornesJour, estDateValide } from '../../common/temps';

export interface Conflit {
  type: 'RESERVATION' | 'FERMETURE';
  debut: Date;
  fin: Date;
  libelle: string;
}

/** Occupation des espaces : conflits, disponibilités, planning. */
@Injectable()
export class PlanningService {
  private readonly logger = new Logger(PlanningService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Libère les blocages temporaires dont le délai est dépassé (paiement en ligne non finalisé,
   * virement non reçu) et annule les réservations correspondantes. Appelé avant chaque
   * prise de créneau et par la tâche programmée.
   */
  async libererBlocagesExpires(db: Db, zoneId?: string): Promise<number> {
    const expirees = await db.occupation.findMany({
      where: {
        statut: StatutOccupation.BLOCAGE_TEMPORAIRE,
        expireLe: { lt: new Date() },
        ...(zoneId ? { zoneId } : {}),
      },
      select: { id: true, reservationId: true },
    });
    if (!expirees.length) return 0;
    await db.occupation.updateMany({
      where: { id: { in: expirees.map((o) => o.id) } },
      data: { statut: StatutOccupation.LIBEREE },
    });
    await db.reservation.updateMany({
      where: {
        id: { in: expirees.map((o) => o.reservationId) },
        statut: { in: [StatutReservation.EN_COURS_PAIEMENT, StatutReservation.ATTENTE_VIREMENT] },
      },
      data: { statut: StatutReservation.ANNULEE, motifAnnulation: 'Délai de paiement dépassé', annuleeLe: new Date() },
    });
    this.logger.log(`Délai de paiement dépassé, créneau libéré : ${expirees.map((o) => court(o.reservationId)).join(', ')}`);
    return expirees.length;
  }

  /**
   * Zones à vérifier pour bloquer `zoneId` : « Tout l'espace » touche toutes les zones,
   * et une zone simple touche aussi « Tout l'espace ».
   */
  async zonesLiees(db: Db, zoneId: string): Promise<string[]> {
    const zones = await db.zone.findMany({ select: { id: true, toutLeSite: true } });
    const zone = zones.find((z) => z.id === zoneId);
    if (zone?.toutLeSite) return zones.map((z) => z.id);
    return [zoneId, ...zones.filter((z) => z.toutLeSite && z.id !== zoneId).map((z) => z.id)];
  }

  /**
   * Sérialise les prises de créneau : la contrainte PostgreSQL protège une même zone,
   * ce verrou protège aussi « Tout l'espace » contre une zone simple réservée au même instant.
   */
  async verrouillerPlanning(db: Db) {
    await db.$queryRaw`SELECT pg_advisory_xact_lock(4100)::text`;
  }

  /** Ce qui empêche de bloquer `zoneId` de `debut` à `finBlocage` (vide = libre). */
  async conflits(db: Db, zoneId: string, debut: Date, finEvenement: Date, finBlocage: Date, exclureReservationId?: string): Promise<Conflit[]> {
    const maintenant = new Date();
    const zoneIds = await this.zonesLiees(db, zoneId);
    const occupations = await db.occupation.findMany({
      where: {
        zoneId: { in: zoneIds },
        statut: { not: StatutOccupation.LIBEREE },
        debut: { lt: finBlocage },
        finBlocage: { gt: debut },
        ...(exclureReservationId ? { reservationId: { not: exclureReservationId } } : {}),
        OR: [{ statut: StatutOccupation.FERME }, { expireLe: null }, { expireLe: { gt: maintenant } }],
      },
      include: { reservation: { select: { reference: true, finPrevue: true } } },
    });
    const fermetures = await db.fermeture.findMany({
      where: { OR: [{ zoneId: { in: zoneIds } }, { zoneId: null }], debut: { lt: finEvenement }, fin: { gt: debut } },
    });
    return [
      ...occupations.map<Conflit>((o) => ({
        type: 'RESERVATION',
        debut: o.debut,
        fin: o.finBlocage,
        libelle: o.statut === StatutOccupation.FERME ? 'Réservé (battement compris)' : 'En cours de réservation',
      })),
      ...fermetures.map<Conflit>((f) => ({ type: 'FERMETURE', debut: f.debut, fin: f.fin, libelle: `Fermé : ${f.motif}` })),
    ];
  }

  /**
   * Disponibilités publiques d'une journée : pour chaque zone active, les plages déjà prises
   * (battement inclus). Aucune donnée client n'est exposée.
   */
  async disponibilitesJour(date: string) {
    if (!estDateValide(date)) return [];
    const { debut, fin } = bornesJour(date);
    // On regarde large (veille/lendemain) pour attraper les événements qui débordent sur minuit.
    const fenetreDebut = new Date(debut.getTime() - 12 * 3600_000);
    const fenetreFin = new Date(fin.getTime() + 12 * 3600_000);
    const zones = await this.prisma.zone.findMany({ where: { actif: true }, orderBy: { ordre: 'asc' } });
    const maintenant = new Date();
    const occupations = await this.prisma.occupation.findMany({
      where: {
        statut: { not: StatutOccupation.LIBEREE },
        debut: { lt: fenetreFin },
        finBlocage: { gt: fenetreDebut },
        OR: [{ statut: StatutOccupation.FERME }, { expireLe: { gt: maintenant } }],
      },
      orderBy: { debut: 'asc' },
    });
    const fermetures = await this.prisma.fermeture.findMany({
      where: { debut: { lt: fenetreFin }, fin: { gt: fenetreDebut } },
    });
    const toutLeSite = new Set(zones.filter((z) => z.toutLeSite).map((z) => z.id));
    // « Tout l'espace » est pris dès qu'une zone l'est, et inversement.
    const touche = (z: { id: string; toutLeSite: boolean }, zoneId: string) => z.toutLeSite || zoneId === z.id || toutLeSite.has(zoneId);
    return zones.map((z) => ({
      zoneId: z.id,
      code: z.code,
      nom: z.nom,
      plagesPrises: [
        ...occupations.filter((o) => touche(z, o.zoneId)).map((o) => ({ debut: o.debut, fin: o.finBlocage, motif: 'Réservé' })),
        ...fermetures
          .filter((f) => !f.zoneId || touche(z, f.zoneId))
          .map((f) => ({ debut: f.debut, fin: f.fin, motif: 'Fermé' })),
      ],
    }));
  }

  /** Planning du personnel : réservations actives (shootings compris) entre deux dates. */
  async planning(du: Date, au: Date) {
    return this.prisma.reservation.findMany({
      where: {
        debut: { lt: au },
        finPrevue: { gt: du },
        statut: { notIn: [StatutReservation.ANNULEE] },
      },
      orderBy: { debut: 'asc' },
      select: {
        id: true,
        reference: true,
        debut: true,
        finPrevue: true,
        statut: true,
        canal: true,
        nbPersonnes: true,
        libelleEvenement: true,
        zone: { select: { id: true, code: true, nom: true } },
        typeEvenement: { select: { code: true, nom: true } },
        creneau: { select: { libelle: true } },
        client: { select: { nom: true, prenom: true, telephone: true } },
        occupation: { select: { finBlocage: true, statut: true } },
        totalFige: true,
      },
    });
  }
}

export type PlanningLigne = Prisma.PromiseReturnType<PlanningService['planning']>[number];
