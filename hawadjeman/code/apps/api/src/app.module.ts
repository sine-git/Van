import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { SpacesModule } from './modules/spaces/spaces.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { SiteContentModule } from './modules/site-content/site-content.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('MONGODB_URI', 'mongodb://localhost:27017/hawadjeman'),
      }),
    }),
    // Phase 1 — Modules Métier
    SpacesModule,
    ClientsModule,
    ReservationsModule,
    PaymentsModule,
    SiteContentModule,
    // Phase 2+ — Modules Évolutifs à brancher ici :
    // StaffModule, InventoryModule, FinanceModule
  ],
})
export class AppModule {}
