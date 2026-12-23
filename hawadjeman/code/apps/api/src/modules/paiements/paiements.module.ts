import { Body, Controller, Get, Headers, HttpCode, Module, Param, ParseUUIDPipe, Post, RawBodyRequest, Req } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { MoyenPaiement } from '@prisma/client';
import { IsEnum, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Request } from 'express';
import { Public } from '../../common/auth';
import { CaisseModule } from '../caisse/caisse.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { PaiementsService } from './paiements.service';

class InitierDto {
  @IsEnum(MoyenPaiement) operateur: MoyenPaiement;
  @IsString() @IsNotEmpty() @MaxLength(30) telephone: string;
}

class SimulationDto {
  @IsIn(['SUCCES', 'ECHEC']) statut: 'SUCCES' | 'ECHEC';
}

/** Paiement en ligne : demande, suivi, notifications des opérateurs. */
@Public()
@Controller('public/paiements')
export class PaiementsController {
  constructor(private readonly paiements: PaiementsService) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('reservations/:id')
  initier(@Param('id', ParseUUIDPipe) id: string, @Body() d: InitierDto, @Headers('idempotency-key') cle?: string) {
    return this.paiements.initier(id, d.operateur, d.telephone, cle?.slice(0, 100));
  }

  @Get('transactions/:id')
  statut(@Param('id', ParseUUIDPipe) id: string) {
    return this.paiements.statut(id);
  }

  /** Notifications des opérateurs (signées). */
  @SkipThrottle()
  @Post('notifications/:fournisseur')
  @HttpCode(200)
  notification(@Param('fournisseur') f: string, @Req() req: RawBodyRequest<Request>, @Headers('x-signature') signature?: string) {
    return this.paiements.notification(f, req.rawBody, signature, req.body);
  }

  /** Simulateur de développement : désactivé dès que PAYMENT_PROVIDER n'est pas « simulator ». */
  @Post('transactions/:id/simulation')
  simuler(@Param('id', ParseUUIDPipe) id: string, @Body() d: SimulationDto) {
    return this.paiements.simuler(id, d.statut);
  }
}

@Module({ imports: [CaisseModule, ReservationsModule], controllers: [PaiementsController], providers: [PaiementsService], exports: [PaiementsService] })
export class PaiementsModule {}
