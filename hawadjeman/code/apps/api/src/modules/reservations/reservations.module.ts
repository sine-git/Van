import { BadRequestException, Body, Controller, Get, Logger, Module, NotFoundException, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { Canal } from '@prisma/client';
import { JetonPersonnel, Public, Roles, Utilisateur } from '../../common/auth';
import { ParametresService } from '../../common/parametres.service';
import { PrismaService } from '../../common/prisma.service';
import { bornesJour, estDateValide } from '../../common/temps';
import { CaisseModule } from '../caisse/caisse.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { PlanningService } from '../planning/planning.service';
import {
  AnnulationDto,
  CreerReservationEnLigneDto,
  CreerReservationGuichetDto,
  DemandeReservationDto,
  EncaissementDto,
  RechercheReservationsDto,
  RemboursementDto,
  RemiseDto,
  RestitutionCautionDto,
} from './dto';
import { listePdf, listeXlsx, resumeFiltres } from './export-liste';
import { listeDocx } from './export-word';
import { PreparationService } from './preparation.service';
import { ReservationsService } from './reservations.service';

/** Site public : aucune donnée personnelle d'autres clients n'est exposée. */
@Public()
@Controller('public')
export class ReservationsPubliquesController {
  constructor(
    private readonly reservations: ReservationsService,
    private readonly planning: PlanningService,
    private readonly prisma: PrismaService,
    private readonly parametres: ParametresService,
  ) {}

  @Get('disponibilites')
  disponibilites(@Query('date') date: string) {
    return this.planning.disponibilitesJour(date);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post('devis')
  devis(@Body() d: DemandeReservationDto) {
    return this.reservations.devis(d, Canal.EN_LIGNE);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('reservations')
  creer(@Body() d: CreerReservationEnLigneDto) {
    return this.reservations.creerEnLigne(d);
  }

  /** Suivi d'une réservation en ligne : l'identifiant (aléatoire, impossible à deviner) sert de clé. */
  @Get('reservations/:id')
  async suivi(@Param('id', ParseUUIDPipe) id: string) {
    const r = await this.reservations.detail(id).catch(() => null);
    if (!r || r.canal !== Canal.EN_LIGNE) throw new NotFoundException('Réservation introuvable');
    const p = await this.parametres.lire();
    const derniere = await this.prisma.transactionPaiement.findFirst({ where: { reservationId: id }, orderBy: { createdAt: 'desc' } });
    return {
      id: r.id,
      reference: r.reference,
      statut: r.statut,
      motifAnnulation: r.motifAnnulation,
      typeEvenement: r.typeEvenement.nom,
      creneau: r.creneau?.libelle ?? null,
      zone: r.zone?.nom ?? null,
      debut: r.debut,
      fin: r.finPrevue,
      nbPersonnes: r.nbPersonnes,
      client: { prenom: r.client.prenom, nom: r.client.nom, telephone: r.client.telephone },
      lignes: r.lignes,
      total: r.totalFige,
      montantPaye: r.montantPaye,
      soldeRestant: r.soldeRestant,
      caution: r.caution ? { montant: r.caution.montant, statut: r.caution.statut } : null,
      expireLe: r.occupation?.expireLe ?? null,
      facture: r.facture?.numero ?? null,
      coordonneesVirement: r.statut === 'ATTENTE_VIREMENT' ? p.coordonneesVirement : null,
      derniereTransaction: derniere ? { id: derniere.id, statut: derniere.statut, operateur: derniere.operateur, message: derniere.message } : null,
    };
  }
}

@Controller()
export class ReservationsGuichetController {
  private readonly logger = new Logger('Exports');

  constructor(
    private readonly reservations: ReservationsService,
    private readonly planning: PlanningService,
    private readonly parametres: ParametresService,
  ) {}

  @Get('guichet/clients/:telephone')
  client(@Param('telephone') telephone: string) {
    return this.reservations.ficheClient(telephone);
  }

  @Post('guichet/devis')
  devis(@Body() d: DemandeReservationDto) {
    return this.reservations.devis(d, Canal.GUICHET);
  }

  @Post('guichet/reservations')
  creer(@Body() d: CreerReservationGuichetDto, @Utilisateur() u: JetonPersonnel) {
    return this.reservations.creerGuichet(d, u);
  }

  @Get('reservations')
  liste(@Query() f: RechercheReservationsDto) {
    return this.reservations.liste(f);
  }

  /** La liste de l'écran, avec les mêmes filtres, en PDF, Excel ou Word (jusqu'à 5 000 lignes). */
  @Get('reservations/export.:format')
  async exporter(@Param('format') format: string, @Query() f: RechercheReservationsDto, @Res() res: Response) {
    const types: Record<string, string> = {
      pdf: 'application/pdf',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    if (!types[format]) throw new BadRequestException('Format : pdf, xlsx ou docx');
    const lignes = await this.reservations.pourExport(f);
    const p = await this.parametres.lire();
    const nom = `reservations-${new Date().toISOString().slice(0, 10)}`;
    const generer = { pdf: listePdf, xlsx: listeXlsx, docx: listeDocx }[format as 'pdf' | 'xlsx' | 'docx'];
    const fichier = await generer(lignes, f, p.nomEtablissement);
    this.logger.log(`Export ${format.toUpperCase()} : ${lignes.length} réservation(s) — ${resumeFiltres(f)}`);
    res.setHeader('Content-Type', types[format]);
    res.setHeader('Content-Disposition', `attachment; filename="${nom}.${format}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.end(fichier);
  }

  @Get('reservations/a-percevoir')
  aPercevoir() {
    return this.reservations.aPercevoir();
  }

  @Get('planning')
  planningPeriode(@Query('du') du: string, @Query('au') au: string) {
    const debut = estDateValide(du) ? bornesJour(du).debut : bornesJour(new Date().toISOString().slice(0, 10)).debut;
    const fin = estDateValide(au) ? bornesJour(au).fin : new Date(debut.getTime() + 7 * 86_400_000);
    return this.planning.planning(debut, fin);
  }

  @Get('reservations/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.reservations.detail(id);
  }

  @Post('reservations/:id/encaissements')
  encaisser(@Param('id', ParseUUIDPipe) id: string, @Body() d: EncaissementDto, @Utilisateur() u: JetonPersonnel) {
    return this.reservations.encaisser(id, d, u);
  }

  @Post('reservations/:id/caution/restitution')
  restituer(@Param('id', ParseUUIDPipe) id: string, @Body() d: RestitutionCautionDto, @Utilisateur() u: JetonPersonnel) {
    return this.reservations.restituerCaution(id, d, u);
  }

  @Roles('ADMIN')
  @Post('admin/reservations/:id/annulation')
  annuler(@Param('id', ParseUUIDPipe) id: string, @Body() d: AnnulationDto, @Utilisateur() u: JetonPersonnel) {
    return this.reservations.annuler(id, d, u.sub);
  }

  @Roles('ADMIN')
  @Post('admin/reservations/:id/remboursement')
  rembourser(@Param('id', ParseUUIDPipe) id: string, @Body() d: RemboursementDto, @Utilisateur() u: JetonPersonnel) {
    return this.reservations.rembourser(id, d, u);
  }

  @Roles('ADMIN')
  @Post('admin/reservations/:id/remise')
  remise(@Param('id', ParseUUIDPipe) id: string, @Body() d: RemiseDto, @Utilisateur() u: JetonPersonnel) {
    return this.reservations.remise(id, d, u);
  }
}

@Module({
  imports: [CaisseModule, NotificationsModule],
  controllers: [ReservationsPubliquesController, ReservationsGuichetController],
  providers: [ReservationsService, PreparationService, PlanningService],
  exports: [ReservationsService, PlanningService],
})
export class ReservationsModule {}
