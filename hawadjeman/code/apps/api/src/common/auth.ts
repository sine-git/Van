import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';

/**
 * Accès :
 *  - par défaut, une route exige un compte du personnel (caissière ou admin) ;
 *  - @Public() : ouverte à tous ;
 *  - @Roles('ADMIN') : réservée aux rôles indiqués ;
 *  - @EspaceClient() : réservée à un client connecté par code SMS.
 */
export const CLE_PUBLIC = 'acces:public';
export const CLE_ROLES = 'acces:roles';
export const CLE_CLIENT = 'acces:client';

export const Public = () => SetMetadata(CLE_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(CLE_ROLES, roles);
export const EspaceClient = () => SetMetadata(CLE_CLIENT, true);

export interface JetonPersonnel {
  type: 'personnel';
  sub: string;
  role: Role;
  nom: string;
}

export interface JetonClient {
  type: 'client';
  sub: string;
}

/** Paramètre de contrôleur : le membre du personnel connecté. */
export const Utilisateur = createParamDecorator((_: unknown, ctx: ExecutionContext): JetonPersonnel => {
  return ctx.switchToHttp().getRequest().utilisateur;
});

/** Paramètre de contrôleur : le client connecté par code SMS. */
export const ClientConnecte = createParamDecorator((_: unknown, ctx: ExecutionContext): JetonClient => {
  return ctx.switchToHttp().getRequest().client;
});

/** Vérifie le jeton de chaque requête et pose req.utilisateur (personnel) ou req.client. Les refus apparaissent dans le log HTTP. */
@Injectable()
export class AccesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const cibles = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(CLE_PUBLIC, cibles)) return true;

    const req = ctx.switchToHttp().getRequest();
    const entete: string | undefined = req.headers.authorization;
    if (!entete?.startsWith('Bearer ')) throw new UnauthorizedException('Connexion requise');

    let jeton: JetonPersonnel | JetonClient;
    try {
      jeton = await this.jwt.verifyAsync(entete.slice(7));
    } catch {
      throw new UnauthorizedException('Session expirée, reconnectez-vous');
    }

    if (this.reflector.getAllAndOverride<boolean>(CLE_CLIENT, cibles)) {
      if (jeton.type !== 'client') throw new ForbiddenException('Espace réservé aux clients');
      req.client = jeton;
      return true;
    }

    if (jeton.type !== 'personnel') throw new ForbiddenException('Espace réservé au personnel');
    const roles = this.reflector.getAllAndOverride<Role[]>(CLE_ROLES, cibles);
    if (roles?.length && !roles.includes(jeton.role)) {
      throw new ForbiddenException('Action réservée à l’administrateur');
    }
    req.utilisateur = jeton;
    return true;
  }
}
