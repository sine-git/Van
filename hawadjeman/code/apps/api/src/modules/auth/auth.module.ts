import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { AuditService } from '../../common/audit.service';
import { JetonPersonnel, Public, Roles, Utilisateur } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';

class ConnexionDto {
  @IsString() @IsNotEmpty() @MaxLength(60) identifiant: string;
  @IsString() @IsNotEmpty() @MaxLength(200) motDePasse: string;
}

class CreerUtilisateurDto {
  @IsString() @IsNotEmpty() @MaxLength(80) nom: string;
  @Matches(/^[a-z0-9._-]{3,40}$/, { message: 'identifiant : 3 à 40 caractères (minuscules, chiffres, . _ -)' }) identifiant: string;
  @IsString() @MinLength(10, { message: 'mot de passe : 10 caractères minimum' }) @MaxLength(200) motDePasse: string;
  @IsEnum(Role) role: Role;
}

class ModifierUtilisateurDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) nom?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsBoolean() actif?: boolean;
  @IsOptional() @IsString() @MinLength(10, { message: 'mot de passe : 10 caractères minimum' }) @MaxLength(200) motDePasse?: string;
}

const SELECT_PUBLIC = { id: true, nom: true, identifiant: true, role: true, actif: true, createdAt: true } as const;

@Injectable()
export class AuthService {
  /** Anti force brute : 5 échecs par identifiant → blocage 15 min. */
  private readonly echecs = new Map<string, { nb: number; jusqua: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  async connexion(dto: ConnexionDto) {
    const cle = dto.identifiant.toLowerCase().trim();
    const e = this.echecs.get(cle);
    if (e && e.nb >= 5 && e.jusqua > Date.now()) throw new UnauthorizedException('Trop de tentatives, réessayez dans 15 minutes');

    const u = await this.prisma.utilisateur.findUnique({ where: { identifiant: cle } });
    const ok = u && u.actif && (await bcrypt.compare(dto.motDePasse, u.motDePasseHash));
    if (!u || !ok) {
      const nb = (e && e.jusqua > Date.now() ? e.nb : 0) + 1;
      this.echecs.set(cle, { nb, jusqua: Date.now() + 15 * 60_000 });
      throw new UnauthorizedException('Identifiant ou mot de passe incorrect');
    }
    this.echecs.delete(cle);
    const jeton: JetonPersonnel = { type: 'personnel', sub: u.id, role: u.role, nom: u.nom };
    await this.audit.tracer(null, { utilisateurId: u.id, action: 'CONNEXION', entite: 'Utilisateur', entiteId: u.id });
    return { jeton: await this.jwt.signAsync(jeton), utilisateur: { id: u.id, nom: u.nom, identifiant: u.identifiant, role: u.role } };
  }

  async moi(id: string) {
    const u = await this.prisma.utilisateur.findUnique({ where: { id }, select: SELECT_PUBLIC });
    if (!u || !u.actif) throw new UnauthorizedException('Compte désactivé');
    return u;
  }

  liste() {
    return this.prisma.utilisateur.findMany({ select: SELECT_PUBLIC, orderBy: { nom: 'asc' } });
  }

  async creer(dto: CreerUtilisateurDto, auteur: JetonPersonnel) {
    const u = await this.prisma.utilisateur.create({
      data: { nom: dto.nom.trim(), identifiant: dto.identifiant, role: dto.role, motDePasseHash: await bcrypt.hash(dto.motDePasse, 10) },
      select: SELECT_PUBLIC,
    });
    await this.audit.tracer(null, { utilisateurId: auteur.sub, action: 'CREATION_UTILISATEUR', entite: 'Utilisateur', entiteId: u.id, apres: { identifiant: u.identifiant, role: u.role } });
    return u;
  }

  async modifier(id: string, dto: ModifierUtilisateurDto, auteur: JetonPersonnel) {
    const avant = await this.prisma.utilisateur.findUnique({ where: { id }, select: SELECT_PUBLIC });
    if (!avant) throw new NotFoundException('Utilisateur introuvable');
    if (id === auteur.sub && (dto.actif === false || (dto.role && dto.role !== 'ADMIN'))) {
      throw new BadRequestException('Vous ne pouvez pas retirer vos propres droits');
    }
    const u = await this.prisma.utilisateur.update({
      where: { id },
      data: {
        nom: dto.nom?.trim(),
        role: dto.role,
        actif: dto.actif,
        ...(dto.motDePasse ? { motDePasseHash: await bcrypt.hash(dto.motDePasse, 10) } : {}),
      },
      select: SELECT_PUBLIC,
    });
    await this.audit.tracer(null, {
      utilisateurId: auteur.sub, action: 'MODIFICATION_UTILISATEUR', entite: 'Utilisateur', entiteId: id,
      avant, apres: { ...u, motDePasseChange: !!dto.motDePasse },
    });
    return u;
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('connexion')
  @HttpCode(200)
  connexion(@Body() dto: ConnexionDto) {
    return this.auth.connexion(dto);
  }

  @Get('moi')
  moi(@Utilisateur() u: JetonPersonnel) {
    return this.auth.moi(u.sub);
  }
}

@Roles('ADMIN')
@Controller('admin/utilisateurs')
export class UtilisateursController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  liste() {
    return this.auth.liste();
  }

  @Post()
  creer(@Body() dto: CreerUtilisateurDto, @Utilisateur() u: JetonPersonnel) {
    return this.auth.creer(dto, u);
  }

  @Patch(':id')
  modifier(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ModifierUtilisateurDto, @Utilisateur() u: JetonPersonnel) {
    return this.auth.modifier(id, dto, u);
  }
}

@Module({ controllers: [AuthController, UtilisateursController], providers: [AuthService] })
export class AuthModule {}
