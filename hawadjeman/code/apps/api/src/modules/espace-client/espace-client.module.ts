import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Injectable, Logger, Module, Param, Post, Res, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import * as bcrypt from 'bcryptjs';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { randomInt } from 'crypto';
import { Response } from 'express';
import { ClientConnecte, EspaceClient, JetonClient, Public } from '../../common/auth';
import { court, masquerTelephone } from '../../common/journalisation';
import { PrismaService } from '../../common/prisma.service';
import { normaliserTelephone } from '../../common/telephone';
import { ajouterMinutes } from '../../common/temps';
import { DocumentsService } from '../facturation/documents.service';
import { FacturationModule } from '../facturation/facturation.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { NotificationsService } from '../notifications/notifications.service';

class DemandeCodeDto {
  @IsString() @IsNotEmpty() @MaxLength(30) telephone: string;
}

class ConnexionClientDto extends DemandeCodeDto {
  @Matches(/^\d{6}$/, { message: 'Le code contient 6 chiffres' }) code: string;
}

/**
 * « Mes réservations » sans mot de passe : le client reçoit un code à 6 chiffres par SMS.
 * La réponse est identique que le numéro soit connu ou non (on ne révèle pas qui est client).
 */
@Injectable()
export class EspaceClientService {
  private readonly logger = new Logger(EspaceClientService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Étape 1 : envoie un code valable 10 minutes. Seule l'empreinte du code est gardée en base. */
  async demanderCode(telephoneBrut: string) {
    const telephone = normaliserTelephone(telephoneBrut);
    const client = await this.prisma.client.findUnique({ where: { telephone } });
    const message = { message: 'Si ce numéro a une réservation, un code vient de lui être envoyé par SMS.' };
    if (!client) {
      this.logger.log(`Code demandé pour un numéro inconnu (${masquerTelephone(telephone)}) : rien n'est envoyé`);
      return message;
    }
    const recents = await this.prisma.codeOtp.count({ where: { clientId: client.id, createdAt: { gt: ajouterMinutes(new Date(), -15) } } });
    if (recents >= 3) throw new BadRequestException('Trop de codes demandés, réessayez dans 15 minutes');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.codeOtp.create({ data: { clientId: client.id, codeHash: await bcrypt.hash(code, 8), expireLe: ajouterMinutes(new Date(), 10) } });
    await this.notifications.envoyerDirect(telephone, `HAWA DJEMAN : votre code de connexion est ${code}. Il expire dans 10 minutes.`);
    this.logger.log(`Code de connexion créé pour le client ${court(client.id)}`);
    return message;
  }

  /** Étape 2 : échange le code contre un jeton de 2 heures. Un code sert une fois et bloque après 5 erreurs. */
  async connexion(telephoneBrut: string, code: string) {
    const telephone = normaliserTelephone(telephoneBrut);
    const client = await this.prisma.client.findUnique({ where: { telephone } });
    const otp = client
      ? await this.prisma.codeOtp.findFirst({ where: { clientId: client.id, utilise: false, expireLe: { gt: new Date() } }, orderBy: { createdAt: 'desc' } })
      : null;
    if (!client || !otp || otp.tentatives >= 5) {
      this.logger.warn(`Connexion refusée pour ${masquerTelephone(telephone)} : ${!client ? 'numéro inconnu' : !otp ? 'aucun code valide' : 'trop de tentatives'}`);
      throw new UnauthorizedException('Code invalide ou expiré');
    }
    if (!(await bcrypt.compare(code, otp.codeHash))) {
      await this.prisma.codeOtp.update({ where: { id: otp.id }, data: { tentatives: { increment: 1 } } });
      this.logger.warn(`Code erroné pour le client ${court(client.id)} (tentative ${otp.tentatives + 1}/5)`);
      throw new UnauthorizedException('Code invalide ou expiré');
    }
    await this.prisma.codeOtp.update({ where: { id: otp.id }, data: { utilise: true } });
    this.logger.log(`Client ${court(client.id)} connecté`);
    const jeton: JetonClient = { type: 'client', sub: client.id };
    return { jeton: await this.jwt.signAsync(jeton, { expiresIn: '2h' }), client: { prenom: client.prenom, nom: client.nom, telephone: client.telephone } };
  }

  /** Réservations du client connecté, les plus récentes d'abord. */
  reservations(clientId: string) {
    return this.prisma.reservation.findMany({
      where: { clientId },
      orderBy: { debut: 'desc' },
      select: {
        id: true, reference: true, statut: true, debut: true, finPrevue: true, totalFige: true, canal: true, nbPersonnes: true,
        typeEvenement: { select: { nom: true } }, creneau: { select: { libelle: true } }, zone: { select: { nom: true } },
        facture: { select: { numero: true } },
        encaissements: { select: { nature: true, montant: true, moyen: true, encaisseLe: true } },
      },
    });
  }
}

/** Routes de « Mes réservations » : demande de code, connexion, liste et factures. */
@Controller('public/espace-client')
export class EspaceClientController {
  constructor(
    private readonly s: EspaceClientService,
    private readonly documents: DocumentsService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('code')
  @HttpCode(200)
  code(@Body() d: DemandeCodeDto) {
    return this.s.demanderCode(d.telephone);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('connexion')
  @HttpCode(200)
  connexion(@Body() d: ConnexionClientDto) {
    return this.s.connexion(d.telephone, d.code);
  }

  @EspaceClient()
  @Get('reservations')
  reservations(@ClientConnecte() c: JetonClient) {
    return this.s.reservations(c.sub);
  }

  @EspaceClient()
  @Get('factures/:numero')
  async facture(@Param('numero') numero: string, @ClientConnecte() c: JetonClient, @Res() res: Response) {
    const f = await this.prisma.facture.findUnique({ where: { numero }, include: { reservation: { select: { clientId: true } } } });
    // Un client ne peut lire que ses propres factures.
    if (!f || f.reservation.clientId !== c.sub) throw new ForbiddenException();
    const pdf = await this.documents.facturePdf(numero);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${numero}.pdf"`);
    res.end(pdf);
  }
}

@Module({ imports: [NotificationsModule, FacturationModule], controllers: [EspaceClientController], providers: [EspaceClientService] })
export class EspaceClientModule {}
