import { Controller, Get, Injectable, Logger, Module, Query, Res } from '@nestjs/common';
import { NatureEncaissement, StatutReservation } from '@prisma/client';
import { Response } from 'express';
import { Roles } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';
import { bornesJour, dateLocale, estDateValide, formatDate, heureLocale } from '../../common/temps';

const NATURES_CA: NatureEncaissement[] = ['ACOMPTE', 'SOLDE', 'TOTAL', 'REMBOURSEMENT'];

@Injectable()
export class RapportsService {
  private readonly logger = new Logger(RapportsService.name);

  constructor(private readonly prisma: PrismaService) {}

  periode(du?: string, au?: string) {
    const aujourdhui = dateLocale(new Date());
    const debutMois = aujourdhui.slice(0, 8) + '01';
    const d = estDateValide(du ?? '') ? du! : debutMois;
    const a = estDateValide(au ?? '') ? au! : aujourdhui;
    return { du: d, au: a, debut: bornesJour(d).debut, fin: bornesJour(a).fin };
  }

  async tableauDeBord(du?: string, au?: string) {
    const p = this.periode(du, au);
    const encaissements = await this.prisma.encaissement.findMany({
      where: { encaisseLe: { gte: p.debut, lt: p.fin }, nature: { in: NATURES_CA } },
      select: { montant: true, moyen: true, sessionId: true, encaisseParId: true, encaissePar: { select: { nom: true } }, reservation: { select: { canal: true, zone: { select: { nom: true } }, typeEvenement: { select: { nom: true } } } } },
    });
    const grouper = (cle: (e: (typeof encaissements)[number]) => string) => {
      const m = new Map<string, number>();
      for (const e of encaissements) m.set(cle(e), (m.get(cle(e)) ?? 0) + e.montant);
      return [...m.entries()].map(([libelle, montant]) => ({ libelle, montant })).sort((a, b) => b.montant - a.montant);
    };

    const reservations = await this.prisma.reservation.findMany({
      where: { debut: { gte: p.debut, lt: p.fin } },
      select: { statut: true, zoneId: true, debut: true, finPrevue: true, occupation: { select: { statut: true } } },
    });
    const parStatut = Object.values(StatutReservation).map((s) => ({ statut: s, nombre: reservations.filter((r) => r.statut === s).length }));

    // Taux d'occupation : heures réservées / heures d'ouverture (09h-minuit = 15 h par jour).
    const jours = Math.max(1, Math.round((p.fin.getTime() - p.debut.getTime()) / 86_400_000));
    const zones = await this.prisma.zone.findMany({ where: { actif: true }, orderBy: { ordre: 'asc' } });
    const occupation = zones.map((z) => {
      const heures = reservations
        .filter((r) => r.zoneId === z.id && r.statut !== 'ANNULEE')
        .reduce((s, r) => s + (r.finPrevue.getTime() - r.debut.getTime()) / 3_600_000, 0);
      return { zone: z.nom, heures: Math.round(heures), taux: Math.min(100, Math.round((heures / (jours * 15)) * 100)) };
    });

    const actives = await this.prisma.reservation.findMany({
      where: { statut: { in: ['ACOMPTE_VERSE', 'CONFIRMEE', 'TERMINEE'] } },
      select: { id: true, totalFige: true, statut: true },
    });
    const payes = await this.prisma.encaissement.groupBy({ by: ['reservationId'], where: { reservationId: { in: actives.map((r) => r.id) }, nature: { in: NATURES_CA } }, _sum: { montant: true } });
    const paye = new Map(payes.map((x) => [x.reservationId, x._sum.montant ?? 0]));
    const soldesDus = actives.filter((r) => r.statut === 'ACOMPTE_VERSE').reduce((s, r) => s + Math.max(0, r.totalFige - (paye.get(r.id) ?? 0)), 0);
    const cautions = await this.prisma.caution.aggregate({ where: { statut: 'ENCAISSEE' }, _sum: { montant: true }, _count: true });
    const clientsARisque = await this.prisma.client.count({ where: { nbAnnulations: { gte: 2 } } });

    return {
      periode: { du: p.du, au: p.au },
      chiffreAffaires: encaissements.reduce((s, e) => s + e.montant, 0),
      parMoyen: grouper((e) => e.moyen),
      parCanal: grouper((e) => e.reservation.canal),
      parZone: grouper((e) => e.reservation.zone?.nom ?? 'Sans zone'),
      parType: grouper((e) => e.reservation.typeEvenement.nom),
      parCaissiere: grouper((e) => e.encaissePar?.nom ?? 'En ligne'),
      reservationsParStatut: parStatut,
      annulations: parStatut.find((s) => s.statut === 'ANNULEE')?.nombre ?? 0,
      occupation,
      soldesDus,
      cautionsEnCours: { montant: cautions._sum.montant ?? 0, nombre: cautions._count },
      clientsARisque,
    };
  }

  /** Réservations de la période au format CSV pour Excel. */
  async exportReservations(du?: string, au?: string): Promise<string> {
    const p = this.periode(du, au);
    const lignes = await this.prisma.reservation.findMany({
      where: { debut: { gte: p.debut, lt: p.fin } },
      orderBy: { debut: 'asc' },
      include: { client: true, zone: true, typeEvenement: true, creneau: true, facture: true, encaissements: true },
    });
    const echapper = (v: unknown) => {
      const s = String(v ?? '');
      return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const entete = ['Référence', 'Facture', 'Date', 'Début', 'Fin', 'Type', 'Moment', 'Zone', 'Personnes', 'Client', 'Téléphone', 'Canal', 'Statut', 'Total', 'Payé', 'Reste'];
    const corps = lignes.map((r) => {
      const payeTotal = r.encaissements.filter((e) => NATURES_CA.includes(e.nature)).reduce((s, e) => s + e.montant, 0);
      return [
        r.reference, r.facture?.numero, formatDate(r.debut), heureLocale(r.debut), heureLocale(r.finPrevue), r.typeEvenement.nom, r.creneau?.libelle,
        r.zone?.nom, r.nbPersonnes, `${r.client.prenom} ${r.client.nom}`, r.client.telephone, r.canal, r.statut, r.totalFige, payeTotal,
        r.statut === 'ANNULEE' ? 0 : Math.max(0, r.totalFige - payeTotal),
      ].map(echapper).join(';');
    });
    this.logger.log(`Export CSV : ${lignes.length} réservation(s), du ${p.du} au ${p.au}`);
    // BOM UTF-8 + « ; » : s'ouvre directement dans Excel en français.
    return '﻿' + [entete.join(';'), ...corps].join('\n');
  }

  /** 300 dernières actions sensibles, filtrables par élément. */
  journal(entite?: string, entiteId?: string) {
    return this.prisma.journalAudit.findMany({
      where: { ...(entite ? { entite } : {}), ...(entiteId ? { entiteId } : {}) },
      orderBy: { date: 'desc' },
      take: 300,
      include: { utilisateur: { select: { nom: true } } },
    });
  }
}

/** Tableau de bord, export et journal, réservés à l'administrateur. */
@Roles('ADMIN')
@Controller('admin')
export class RapportsController {
  constructor(private readonly s: RapportsService) {}

  @Get('tableau-de-bord')
  tableau(@Query('du') du?: string, @Query('au') au?: string) {
    return this.s.tableauDeBord(du, au);
  }

  @Get('exports/reservations.csv')
  async export(@Query('du') du: string | undefined, @Query('au') au: string | undefined, @Res() res: Response) {
    const csv = await this.s.exportReservations(du, au);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="reservations.csv"');
    res.end(csv);
  }

  @Get('journal')
  journal(@Query('entite') entite?: string, @Query('entiteId') entiteId?: string) {
    return this.s.journal(entite, entiteId);
  }
}

@Module({ controllers: [RapportsController], providers: [RapportsService] })
export class RapportsModule {}
