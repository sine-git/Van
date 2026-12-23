import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { JetonPersonnel, Roles, Utilisateur } from '../../common/auth';
import { CaisseService } from './caisse.service';
import { ComptesService } from './comptes.service';

class OuvertureDto {
  @IsInt() @Min(0) fondInitial: number;
}

class ClotureDto {
  @IsInt() @Min(0) especesComptees: number;
  @IsOptional() @IsString() @MaxLength(500) commentaire?: string;
}

/** Routes de la caisse : ouverture, clôture, consultation. */
@Controller()
export class CaisseController {
  constructor(private readonly caisse: CaisseService) {}

  @Get('caisse/session')
  courante(@Utilisateur() u: JetonPersonnel) {
    return this.caisse.courante(u);
  }

  @Post('caisse/session/ouverture')
  ouvrir(@Body() d: OuvertureDto, @Utilisateur() u: JetonPersonnel) {
    return this.caisse.ouvrir(u, d.fondInitial);
  }

  @Post('caisse/session/cloture')
  cloturer(@Body() d: ClotureDto, @Utilisateur() u: JetonPersonnel) {
    return this.caisse.cloturer(u, d.especesComptees, d.commentaire);
  }

  @Get('caisse/sessions/:id')
  consulter(@Param('id', ParseUUIDPipe) id: string, @Utilisateur() u: JetonPersonnel) {
    return this.caisse.consulter(id, u);
  }

  @Roles('ADMIN')
  @Get('admin/caisse/sessions')
  liste(@Query('du') du?: string, @Query('au') au?: string) {
    return this.caisse.liste(du, au);
  }
}

@Module({ controllers: [CaisseController], providers: [CaisseService, ComptesService], exports: [CaisseService, ComptesService] })
export class CaisseModule {}
