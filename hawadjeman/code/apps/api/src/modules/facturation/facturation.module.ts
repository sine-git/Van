import { Controller, Get, Module, NotFoundException, Param, ParseUUIDPipe, Res } from '@nestjs/common';
import { Response } from 'express';
import { Public } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';
import { CaisseModule } from '../caisse/caisse.module';
import { DocumentsService } from './documents.service';

/** Envoie un PDF à afficher dans le navigateur, sans mise en cache (données personnelles). */
function envoyerPdf(res: Response, nom: string, pdf: Buffer) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${nom}.pdf"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(pdf);
}

/** Téléchargement des factures et des reçus. */
@Controller()
export class FacturationController {
  constructor(
    private readonly documents: DocumentsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('factures/:numero/pdf')
  async facture(@Param('numero') numero: string, @Res() res: Response) {
    envoyerPdf(res, numero, await this.documents.facturePdf(numero));
  }

  @Get('recus/:numero/pdf')
  async recu(@Param('numero') numero: string, @Res() res: Response) {
    envoyerPdf(res, numero, await this.documents.recuPdf(numero));
  }

  /** Facture d'une réservation en ligne, depuis la page de suivi (l'identifiant aléatoire sert de clé). */
  @Public()
  @Get('public/reservations/:id/facture')
  async facturePublique(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const f = await this.prisma.facture.findUnique({ where: { reservationId: id } });
    if (!f) throw new NotFoundException('Facture pas encore disponible');
    envoyerPdf(res, f.numero, await this.documents.facturePdf(f.numero));
  }
}

@Module({ imports: [CaisseModule], controllers: [FacturationController], providers: [DocumentsService], exports: [DocumentsService] })
export class FacturationModule {}
