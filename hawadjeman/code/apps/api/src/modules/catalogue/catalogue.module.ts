import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Prisma, UniteTarif } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AuditService } from '../../common/audit.service';
import { JetonPersonnel, Public, Roles, Utilisateur } from '../../common/auth';
import { ParametresService } from '../../common/parametres.service';
import { PrismaService } from '../../common/prisma.service';
import { MediasService } from '../medias/medias.service';

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const CODE = /^[A-Z0-9_]{2,30}$/;

class ZoneDto {
  @IsOptional() @Matches(CODE, { message: 'code : majuscules, chiffres et _' }) code?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60) nom?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsInt() @Min(1) capacite?: number;
  @IsOptional() @IsBoolean() toutLeSite?: boolean;
  @IsOptional() @IsInt() ordre?: number;
  @IsOptional() @IsBoolean() actif?: boolean;
}

class TypeEvenementDto {
  @IsOptional() @Matches(CODE) code?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60) nom?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsBoolean() zoneObligatoire?: boolean;
  @IsOptional() @IsBoolean() bloqueZone?: boolean;
  @IsOptional() @IsBoolean() libelleLibre?: boolean;
  @IsOptional() @IsInt() ordre?: number;
  @IsOptional() @IsBoolean() actif?: boolean;
}

class CreneauDto {
  @IsOptional() @IsUUID() typeEvenementId?: string;
  @IsOptional() @Matches(CODE) code?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60) libelle?: string;
  @IsOptional() @Matches(HEURE) heureDebut?: string;
  @IsOptional() @Matches(HEURE) heureFinStandard?: string;
  @IsOptional() @IsInt() ordre?: number;
  @IsOptional() @IsBoolean() actif?: boolean;
}

class TarifDto {
  @IsUUID() typeEvenementId: string;
  @IsOptional() @IsUUID() zoneId?: string | null;
  @IsOptional() @IsUUID() creneauId?: string | null;
  @IsInt() @Min(0) montant: number;
  @IsEnum(UniteTarif) unite: UniteTarif;
  /** Forfait seulement : personnes comprises, puis prix de chaque personne en plus. */
  @IsOptional() @IsInt() @Min(1) personnesIncluses?: number | null;
  @IsOptional() @IsInt() @Min(0) prixPersonneSup?: number | null;
  @IsOptional() @IsISO8601() valideDu?: string;
}

class FormuleDto {
  @IsOptional() @Matches(CODE) code?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(60) nom?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsInt() @Min(0) prixParPersonne?: number;
  @IsOptional() @IsInt() ordre?: number;
  @IsOptional() @IsBoolean() actif?: boolean;
}

class OptionDto {
  @IsOptional() @Matches(CODE) code?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(80) nom?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsOptional() @IsInt() @Min(0) prix?: number;
  @IsOptional() @IsEnum(UniteTarif) unite?: UniteTarif;
  @IsOptional() @IsBoolean() surDevis?: boolean;
  @IsOptional() @IsBoolean() actif?: boolean;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) typeIds?: string[];
}

class ParametreDto {
  @IsString() @IsNotEmpty() cle: string;
  @IsString() @MaxLength(500) valeur: string;
}
class ParametresDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => ParametreDto) valeurs: ParametreDto[];
}

class FermetureDto {
  @IsOptional() @IsUUID() zoneId?: string | null;
  @IsISO8601() debut: string;
  @IsISO8601() fin: string;
  @IsString() @IsNotEmpty() @MaxLength(200) motif: string;
}

class CguDto {
  @IsString() @MinLength(50) texte: string;
  @IsString() @MinLength(20) texteDroitImage: string;
}

/** Espaces, types d'événement, tarifs, options, paramètres, fermetures et conditions générales. Chaque modification est tracée (et journalisée) par AuditService. */
@Injectable()
export class CatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parametres: ParametresService,
    private readonly audit: AuditService,
    private readonly medias: MediasService,
  ) {}

  /** Tout ce dont le site public et le guichet ont besoin pour composer une réservation. */
  async catalogue(inclureInactifs = false) {
    const actif = inclureInactifs ? {} : { actif: true };
    const [zones, types, formules, options, cgu, p, tarifs] = await Promise.all([
      this.prisma.zone.findMany({ where: actif, orderBy: { ordre: 'asc' } }),
      this.prisma.typeEvenement.findMany({
        where: actif,
        orderBy: { ordre: 'asc' },
        include: { creneaux: { where: actif, orderBy: { ordre: 'asc' } }, options: { where: actif, select: { id: true } } },
      }),
      this.prisma.formuleDeco.findMany({ where: actif, orderBy: { ordre: 'asc' } }),
      this.prisma.optionPrestation.findMany({ where: actif, orderBy: { nom: 'asc' }, include: { types: { select: { id: true } } } }),
      this.prisma.conditionsGenerales.findFirst({ orderBy: { version: 'desc' } }),
      this.parametres.lire(),
      inclureInactifs ? this.prisma.tarif.findMany({ orderBy: [{ typeEvenementId: 'asc' }, { valideDu: 'desc' }] }) : Promise.resolve([]),
    ]);
    const photos = await this.medias.parZone();
    return {
      zones: zones.map((z) => ({ ...z, photos: photos[z.id] ?? [] })),
      types: types.map(({ options: o, ...t }) => ({ ...t, optionIds: o.map((x) => x.id) })),
      formules,
      options: options.map(({ types: t, ...o }) => ({ ...o, typeIds: t.map((x) => x.id) })),
      cgu,
      regles: {
        heureOuverture: p.heureOuverture,
        battementHeures: p.battementHeures,
        heureSupPrix: p.heureSupPrix,
        cautionMontant: p.cautionMontant,
        acomptePourcentage: p.acomptePourcentage,
        blocageEnLigneMinutes: p.blocageEnLigneMinutes,
        blocageVirementHeures: p.blocageVirementHeures,
      },
      ...(inclureInactifs ? { tarifs } : {}),
    };
  }

  /** Trace une modification du catalogue. */
  private async journal(u: JetonPersonnel, action: string, entite: string, entiteId: string, avant: unknown, apres: unknown) {
    await this.audit.tracer(null, { utilisateurId: u.sub, action, entite, entiteId, avant, apres });
  }

  /** Crée (id nul) ou modifie un élément, en gardant ses valeurs avant et après. */
  async enregistrer<T extends { id: string }>(
    u: JetonPersonnel,
    entite: string,
    id: string | null,
    lire: (id: string) => Promise<T | null>,
    ecrire: () => Promise<T>,
  ): Promise<T> {
    const avant = id ? await lire(id) : null;
    const apres = await ecrire();
    await this.journal(u, id ? `MODIFICATION_${entite.toUpperCase()}` : `CREATION_${entite.toUpperCase()}`, entite, apres.id, avant, apres);
    return apres;
  }

  /** Crée ou modifie un espace. */
  zone(u: JetonPersonnel, dto: ZoneDto, id: string | null) {
    if (!id && (!dto.code || !dto.nom || !dto.capacite)) throw new BadRequestException('code, nom et capacité obligatoires');
    return this.enregistrer(u, 'Zone', id, (i) => this.prisma.zone.findUnique({ where: { id: i } }), () =>
      id ? this.prisma.zone.update({ where: { id }, data: dto }) : this.prisma.zone.create({ data: dto as Prisma.ZoneCreateInput }),
    );
  }

  /** Crée ou modifie un type d'événement. */
  type(u: JetonPersonnel, dto: TypeEvenementDto, id: string | null) {
    if (!id && (!dto.code || !dto.nom)) throw new BadRequestException('code et nom obligatoires');
    return this.enregistrer(u, 'TypeEvenement', id, (i) => this.prisma.typeEvenement.findUnique({ where: { id: i } }), () =>
      id ? this.prisma.typeEvenement.update({ where: { id }, data: dto }) : this.prisma.typeEvenement.create({ data: dto as Prisma.TypeEvenementCreateInput }),
    );
  }

  /** Crée ou modifie un moment (déjeuner, dîner…). */
  creneau(u: JetonPersonnel, dto: CreneauDto, id: string | null) {
    if (!id && (!dto.typeEvenementId || !dto.code || !dto.libelle || !dto.heureDebut || !dto.heureFinStandard)) {
      throw new BadRequestException('type, code, libellé, heure de début et de fin obligatoires');
    }
    return this.enregistrer(u, 'Creneau', id, (i) => this.prisma.creneau.findUnique({ where: { id: i } }), () =>
      id
        ? this.prisma.creneau.update({ where: { id }, data: { ...dto, typeEvenementId: undefined } })
        : this.prisma.creneau.create({ data: dto as Prisma.CreneauUncheckedCreateInput }),
    );
  }

  /**
   * Un tarif n'est jamais modifié : on en crée un nouveau, valable à partir d'une date,
   * et l'ancien est clôturé la veille. Les réservations existantes gardent leur prix figé (RG-21).
   */
  async tarif(u: JetonPersonnel, dto: TarifDto) {
    const valideDu = dto.valideDu ? new Date(dto.valideDu.slice(0, 10) + 'T00:00:00Z') : new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z');
    const veille = new Date(valideDu.getTime() - 86_400_000);
    return this.prisma.transaction(async (tx) => {
      const precedents = await tx.tarif.findMany({
        where: { typeEvenementId: dto.typeEvenementId, zoneId: dto.zoneId ?? null, creneauId: dto.creneauId ?? null, OR: [{ valideAu: null }, { valideAu: { gte: valideDu } }] },
      });
      for (const t of precedents) {
        if (t.valideDu >= valideDu) await tx.tarif.delete({ where: { id: t.id } });
        else await tx.tarif.update({ where: { id: t.id }, data: { valideAu: veille } });
      }
      const cree = await tx.tarif.create({
        data: { typeEvenementId: dto.typeEvenementId, zoneId: dto.zoneId ?? null, creneauId: dto.creneauId ?? null, montant: dto.montant, unite: dto.unite, valideDu,
          ...(dto.unite === UniteTarif.FORFAIT && dto.personnesIncluses
            ? { personnesIncluses: dto.personnesIncluses, prixPersonneSup: dto.prixPersonneSup ?? 0 }
            : {}),
        },
      });
      await this.audit.tracer(tx, { utilisateurId: u.sub, action: 'NOUVEAU_TARIF', entite: 'Tarif', entiteId: cree.id, avant: precedents, apres: cree });
      return cree;
    });
  }

  /** Crée ou modifie une formule de décoration. */
  formule(u: JetonPersonnel, dto: FormuleDto, id: string | null) {
    if (!id && (!dto.code || !dto.nom || dto.prixParPersonne === undefined)) throw new BadRequestException('code, nom et prix obligatoires');
    return this.enregistrer(u, 'FormuleDeco', id, (i) => this.prisma.formuleDeco.findUnique({ where: { id: i } }), () =>
      id ? this.prisma.formuleDeco.update({ where: { id }, data: dto }) : this.prisma.formuleDeco.create({ data: dto as Prisma.FormuleDecoCreateInput }),
    );
  }

  /** Crée ou modifie une option et les types d'événement qui la proposent. */
  option(u: JetonPersonnel, dto: OptionDto, id: string | null) {
    const { typeIds, ...data } = dto;
    if (!id && (!dto.code || !dto.nom || dto.prix === undefined)) throw new BadRequestException('code, nom et prix obligatoires');
    const types = typeIds ? { set: typeIds.map((t) => ({ id: t })) } : undefined;
    return this.enregistrer(u, 'OptionPrestation', id, (i) => this.prisma.optionPrestation.findUnique({ where: { id: i } }), () =>
      id
        ? this.prisma.optionPrestation.update({ where: { id }, data: { ...data, ...(types ? { types } : {}) } })
        : this.prisma.optionPrestation.create({ data: { ...(data as Prisma.OptionPrestationCreateInput), types: { connect: (typeIds ?? []).map((t) => ({ id: t })) } } }),
    );
  }

  /** Paramètres bruts, pour l'écran d'administration. */
  listeParametres() {
    return this.prisma.parametre.findMany({ orderBy: { cle: 'asc' } });
  }

  /** Valide puis enregistre les paramètres ; seuls ceux qui changent sont tracés. */
  async modifierParametres(u: JetonPersonnel, dto: ParametresDto) {
    return this.prisma.transaction(async (tx) => {
      for (const { cle, valeur } of dto.valeurs) {
        const v = this.parametres.valider(cle, valeur);
        const avant = await tx.parametre.findUnique({ where: { cle } });
        if (avant?.valeur === v) continue;
        await tx.parametre.upsert({ where: { cle }, update: { valeur: v }, create: { cle, valeur: v } });
        await this.audit.tracer(tx, { utilisateurId: u.sub, action: 'MODIFICATION_PARAMETRE', entite: 'Parametre', entiteId: cle, avant: avant?.valeur, apres: v });
      }
      return tx.parametre.findMany({ orderBy: { cle: 'asc' } });
    });
  }

  /** Fermetures en cours ou à venir. */
  fermetures() {
    return this.prisma.fermeture.findMany({ where: { fin: { gt: new Date() } }, orderBy: { debut: 'asc' }, include: { zone: { select: { nom: true } } } });
  }

  /** Ferme un espace, ou tout le site si aucun espace n'est indiqué. */
  async creerFermeture(u: JetonPersonnel, dto: FermetureDto) {
    const debut = new Date(dto.debut);
    const fin = new Date(dto.fin);
    if (fin <= debut) throw new BadRequestException('La fin doit être après le début');
    const f = await this.prisma.fermeture.create({ data: { zoneId: dto.zoneId ?? null, debut, fin, motif: dto.motif.trim() } });
    await this.audit.tracer(null, { utilisateurId: u.sub, action: 'CREATION_FERMETURE', entite: 'Fermeture', entiteId: f.id, apres: f });
    return f;
  }

  /** Supprime une fermeture : la période redevient réservable. */
  async supprimerFermeture(u: JetonPersonnel, id: string) {
    const f = await this.prisma.fermeture.delete({ where: { id } });
    await this.audit.tracer(null, { utilisateurId: u.sub, action: 'SUPPRESSION_FERMETURE', entite: 'Fermeture', entiteId: id, avant: f });
    return f;
  }

  /** Les CGU ne sont jamais modifiées : une nouvelle version est publiée (chaque réservation garde la sienne). */
  async nouvellesCgu(u: JetonPersonnel, dto: CguDto) {
    const derniere = await this.prisma.conditionsGenerales.findFirst({ orderBy: { version: 'desc' } });
    const cgu = await this.prisma.conditionsGenerales.create({
      data: { version: (derniere?.version ?? 0) + 1, texte: dto.texte.trim(), texteDroitImage: dto.texteDroitImage.trim() },
    });
    await this.audit.tracer(null, { utilisateurId: u.sub, action: 'NOUVELLES_CGU', entite: 'ConditionsGenerales', entiteId: String(cgu.version) });
    return cgu;
  }
}

/** Lecture publique du catalogue ; écriture réservée à l'administrateur. */
@Controller()
export class CatalogueController {
  constructor(private readonly s: CatalogueService) {}

  @Public() @Get('public/catalogue') publique() { return this.s.catalogue(); }
  @Get('catalogue') personnel() { return this.s.catalogue(); }
  @Roles('ADMIN') @Get('admin/catalogue') complet() { return this.s.catalogue(true); }

  @Roles('ADMIN') @Post('admin/zones') creerZone(@Body() d: ZoneDto, @Utilisateur() u: JetonPersonnel) { return this.s.zone(u, d, null); }
  @Roles('ADMIN') @Patch('admin/zones/:id') majZone(@Param('id', ParseUUIDPipe) id: string, @Body() d: ZoneDto, @Utilisateur() u: JetonPersonnel) { return this.s.zone(u, d, id); }

  @Roles('ADMIN') @Post('admin/types') creerType(@Body() d: TypeEvenementDto, @Utilisateur() u: JetonPersonnel) { return this.s.type(u, d, null); }
  @Roles('ADMIN') @Patch('admin/types/:id') majType(@Param('id', ParseUUIDPipe) id: string, @Body() d: TypeEvenementDto, @Utilisateur() u: JetonPersonnel) { return this.s.type(u, d, id); }

  @Roles('ADMIN') @Post('admin/creneaux') creerCreneau(@Body() d: CreneauDto, @Utilisateur() u: JetonPersonnel) { return this.s.creneau(u, d, null); }
  @Roles('ADMIN') @Patch('admin/creneaux/:id') majCreneau(@Param('id', ParseUUIDPipe) id: string, @Body() d: CreneauDto, @Utilisateur() u: JetonPersonnel) { return this.s.creneau(u, d, id); }

  @Roles('ADMIN') @Post('admin/tarifs') creerTarif(@Body() d: TarifDto, @Utilisateur() u: JetonPersonnel) { return this.s.tarif(u, d); }

  @Roles('ADMIN') @Post('admin/formules') creerFormule(@Body() d: FormuleDto, @Utilisateur() u: JetonPersonnel) { return this.s.formule(u, d, null); }
  @Roles('ADMIN') @Patch('admin/formules/:id') majFormule(@Param('id', ParseUUIDPipe) id: string, @Body() d: FormuleDto, @Utilisateur() u: JetonPersonnel) { return this.s.formule(u, d, id); }

  @Roles('ADMIN') @Post('admin/options') creerOption(@Body() d: OptionDto, @Utilisateur() u: JetonPersonnel) { return this.s.option(u, d, null); }
  @Roles('ADMIN') @Patch('admin/options/:id') majOption(@Param('id', ParseUUIDPipe) id: string, @Body() d: OptionDto, @Utilisateur() u: JetonPersonnel) { return this.s.option(u, d, id); }

  @Roles('ADMIN') @Get('admin/parametres') parametres() { return this.s.listeParametres(); }
  @Roles('ADMIN') @Put('admin/parametres') majParametres(@Body() d: ParametresDto, @Utilisateur() u: JetonPersonnel) { return this.s.modifierParametres(u, d); }

  @Get('fermetures') fermetures() { return this.s.fermetures(); }
  @Roles('ADMIN') @Post('admin/fermetures') creerFermeture(@Body() d: FermetureDto, @Utilisateur() u: JetonPersonnel) { return this.s.creerFermeture(u, d); }
  @Roles('ADMIN') @Delete('admin/fermetures/:id') supprimerFermeture(@Param('id', ParseUUIDPipe) id: string, @Utilisateur() u: JetonPersonnel) { return this.s.supprimerFermeture(u, id); }

  @Roles('ADMIN') @Post('admin/cgu') cgu(@Body() d: CguDto, @Utilisateur() u: JetonPersonnel) { return this.s.nouvellesCgu(u, d); }
}

@Module({ controllers: [CatalogueController], providers: [CatalogueService] })
export class CatalogueModule {}
