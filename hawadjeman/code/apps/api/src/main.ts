import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { MediasService } from './modules/medias/medias.service';
import { StockageLocal } from './modules/medias/stockage';

export async function configurer(app: NestExpressApplication) {
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.setGlobalPrefix('api/v1');
  const origines = (process.env.CORS_ORIGIN || 'http://localhost:4300').split(',').map((o) => o.trim());
  app.enableCors({ origin: origines, credentials: false, exposedHeaders: ['Content-Disposition'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
  app.useBodyParser('json', { limit: '1mb' });
  app.set('trust proxy', 1);

  // En stockage local, l'API sert elle-même les photos sous /media (cache long : noms de fichiers uniques).
  const stockage = app.get(MediasService).stockage;
  if (stockage instanceof StockageLocal) {
    app.useStaticAssets(stockage.dossier, { prefix: '/media/', maxAge: '365d', immutable: true, index: false, dotfiles: 'deny' });
  }
  return app;
}

async function demarrer() {
  // rawBody : nécessaire pour vérifier la signature des notifications de paiement.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  await configurer(app);
  app.enableShutdownHooks();
  const port = Number(process.env.PORT || 4100);
  await app.listen(port, '0.0.0.0');
  new Logger('HAWA DJEMAN').log(`API démarrée sur http://localhost:${port}/api/v1`);
}

if (require.main === module) {
  void demarrer();
}
