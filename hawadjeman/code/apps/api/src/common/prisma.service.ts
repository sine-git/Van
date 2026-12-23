import { Global, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/** Client Prisma ou transaction en cours : les services acceptent les deux. */
export type Db = PrismaClient | Prisma.TransactionClient;

/** Accès à PostgreSQL, partagé par toute l'application. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('PostgreSQL');

  async onModuleInit() {
    await this.$connect();
    this.logger.log('Connexion établie');
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Connexion fermée');
  }

  /** Transaction interactive avec un délai confortable pour les opérations de caisse. */
  transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.$transaction(fn, { timeout: 20_000, maxWait: 10_000 });
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
