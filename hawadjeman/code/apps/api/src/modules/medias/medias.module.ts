import {
  Body,
  Controller,
  Delete,
  Get,
  Global,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { EmplacementMedia } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { memoryStorage } from 'multer';
import { JetonPersonnel, Public, Roles, Utilisateur } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';
import { FichierRecu, MediasService, TAILLE_MAX_VIDEO } from './medias.service';

class TeleversementDto {
  @IsEnum(EmplacementMedia) emplacement: EmplacementMedia;
  @IsOptional() @Transform(({ value }) => value || undefined) @IsUUID() zoneId?: string;
  @IsOptional() @Transform(({ value }) => value || undefined) @IsUUID() typeEvenementId?: string;
  @IsOptional() @IsString() @MaxLength(200) texteAlt?: string;
  @IsOptional() @IsString() @MaxLength(300) legende?: string;
}

class ModifierMediaDto {
  @IsOptional() @IsString() @MaxLength(200) texteAlt?: string;
  @IsOptional() @IsString() @MaxLength(300) legende?: string;
  @IsOptional() @IsBoolean() actif?: boolean;
  @IsOptional() @IsUUID() zoneId?: string | null;
  @IsOptional() @IsEnum(EmplacementMedia) emplacement?: EmplacementMedia;
}

class OrdreDto {
  @IsArray() @IsUUID('all', { each: true }) ids: string[];
}

class ContenuDto {
  @IsOptional() @IsString() @MaxLength(120) heroEyebrow?: string;
  @IsOptional() @IsString() @MaxLength(200) heroTitle?: string;
  @IsOptional() @IsString() @MaxLength(600) heroSubtitle?: string;
}

@Controller()
export class MediasController {
  constructor(
    private readonly medias: MediasService,
    private readonly prisma: PrismaService,
  ) {}

  /** Contenu du site vitrine : textes + photos/vidéos actives, prêts à afficher. */
  @Public()
  @Get('public/site')
  async site() {
    const [contenus, medias] = await Promise.all([this.prisma.contenuSite.findMany(), this.medias.liste(undefined, false)]);
    return {
      textes: Object.fromEntries(contenus.map((c) => [c.cle, c.valeur])),
      hero: medias.filter((m) => m.emplacement === 'HERO'),
      galerie: medias.filter((m) => m.emplacement === 'GALERIE'),
      zones: medias.filter((m) => m.emplacement === 'ZONE'),
      typesEvenement: medias.filter((m) => m.emplacement === 'TYPE_EVENEMENT'),
    };
  }

  @Roles('ADMIN')
  @Patch('admin/site')
  async textes(@Body() d: ContenuDto) {
    for (const [cle, valeur] of Object.entries(d)) {
      if (valeur !== undefined) await this.prisma.contenuSite.upsert({ where: { cle }, update: { valeur }, create: { cle, valeur } });
    }
    return this.site();
  }

  @Roles('ADMIN')
  @Get('admin/medias')
  liste(@Query('emplacement') emplacement?: EmplacementMedia) {
    return this.medias.liste(emplacement && emplacement in EmplacementMedia ? emplacement : undefined);
  }

  @Roles('ADMIN')
  @Post('admin/medias')
  @UseInterceptors(FileInterceptor('fichier', { storage: memoryStorage(), limits: { fileSize: TAILLE_MAX_VIDEO, files: 1 } }))
  televerser(@UploadedFile() fichier: FichierRecu, @Body() d: TeleversementDto, @Utilisateur() u: JetonPersonnel) {
    return this.medias.televerser(fichier, d, u);
  }

  @Roles('ADMIN')
  @Patch('admin/medias/:id')
  modifier(@Param('id', ParseUUIDPipe) id: string, @Body() d: ModifierMediaDto, @Utilisateur() u: JetonPersonnel) {
    return this.medias.modifier(id, d, u);
  }

  @Roles('ADMIN')
  @Put('admin/medias/ordre')
  ordre(@Body() d: OrdreDto, @Utilisateur() u: JetonPersonnel) {
    return this.medias.reordonner(d.ids, u);
  }

  @Roles('ADMIN')
  @Delete('admin/medias/:id')
  supprimer(@Param('id', ParseUUIDPipe) id: string, @Utilisateur() u: JetonPersonnel) {
    return this.medias.supprimer(id, u);
  }
}

@Global()
@Module({ controllers: [MediasController], providers: [MediasService], exports: [MediasService] })
export class MediasModule {}
