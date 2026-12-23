import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

/** Traduit les erreurs de base de données en réponses HTTP lisibles. */
@Catch()
export class ErreursFilter implements ExceptionFilter {
  private readonly logger = new Logger('Erreurs');

  /** Le motif d'un refus est transmis au log HTTP (res.locals.motif) ; seules les erreurs imprévues ont leur pile. */
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const corps = exception.getResponse();
      const message = typeof corps === 'string' ? corps : (corps as any).message;
      res.locals.motif = message;
      return res.status(exception.getStatus()).json({
        statusCode: exception.getStatus(),
        message: Array.isArray(message) ? message.join(' • ') : message,
        ...(typeof corps === 'object' && (corps as any).details ? { details: (corps as any).details } : {}),
      });
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      res.locals.motif = `Prisma ${exception.code}`;
      if (exception.code === 'P2002') {
        return res.status(HttpStatus.CONFLICT).json({ statusCode: 409, message: 'Cet élément existe déjà' });
      }
      if (exception.code === 'P2025') {
        return res.status(HttpStatus.NOT_FOUND).json({ statusCode: 404, message: 'Élément introuvable' });
      }
      if (exception.code === 'P2003') {
        return res
          .status(HttpStatus.CONFLICT)
          .json({ statusCode: 409, message: 'Élément utilisé ailleurs : désactivez-le plutôt que de le supprimer' });
      }
    }

    if (estChevauchement(exception)) {
      res.locals.motif = 'créneau déjà pris (contrainte PostgreSQL)';
      return res
        .status(HttpStatus.CONFLICT)
        .json({ statusCode: 409, message: 'Ce créneau vient d’être pris sur cette zone. Choisissez un autre horaire.' });
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return res.status(500).json({ statusCode: 500, message: 'Erreur inattendue, réessayez.' });
  }
}

/** Vrai si l'erreur vient de la contrainte anti-chevauchement de PostgreSQL. */
export function estChevauchement(e: unknown): boolean {
  const texte = e instanceof Error ? e.message : String(e);
  return texte.includes('occupation_sans_chevauchement') || texte.includes('23P01');
}
