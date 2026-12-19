import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccesGuard } from './common/auth';
import { CommonModule } from './common/common.module';
import { ErreursFilter } from './common/erreurs.filter';
import { PrismaModule } from './common/prisma.service';
import { AuthModule } from './modules/auth/auth.module';
import { CaisseModule } from './modules/caisse/caisse.module';
import { CatalogueModule } from './modules/catalogue/catalogue.module';
import { EspaceClientModule } from './modules/espace-client/espace-client.module';
import { FacturationModule } from './modules/facturation/facturation.module';
import { MediasModule } from './modules/medias/medias.module';
import { PaiementsModule } from './modules/paiements/paiements.module';
import { RapportsModule } from './modules/rapports/rapports.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { TachesModule } from './modules/taches/taches.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      global: true,
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret || secret.length < 32) throw new Error('JWT_SECRET manquant ou trop court (32 caractères minimum)');
        return { secret, signOptions: { expiresIn: process.env.JWT_EXPIRES_IN || '12h' } };
      },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    CommonModule,
    MediasModule,
    AuthModule,
    CatalogueModule,
    CaisseModule,
    ReservationsModule,
    PaiementsModule,
    FacturationModule,
    EspaceClientModule,
    RapportsModule,
    TachesModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccesGuard },
    { provide: APP_FILTER, useClass: ErreursFilter },
  ],
})
export class AppModule {}
