import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EmplacementMedia, Media, Prisma, TypeMedia } from '@prisma/client';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { AuditService } from '../../common/audit.service';
import { JetonPersonnel } from '../../common/auth';
import { court } from '../../common/journalisation';
import { PrismaService } from '../../common/prisma.service';
import { creerStockage, Stockage } from './stockage';

/** Tailles générées pour chaque photo (largeur max, en pixels). */
const VARIANTES = { thumb: 480, medium: 1280, large: 2048 } as const;
type NomVariante = keyof typeof VARIANTES;

const IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif'];
const VIDEOS: Record<string, string> = { 'video/mp4': 'mp4', 'video/webm': 'webm' };
export const TAILLE_MAX_IMAGE = 15 * 1024 * 1024;
export const TAILLE_MAX_VIDEO = 80 * 1024 * 1024;

export interface FichierRecu {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

export interface MediaPublic {
  id: string;
  type: TypeMedia;
  emplacement: EmplacementMedia;
  zoneId: string | null;
  typeEvenementId: string | null;
  url: string;
  /** Pour l'attribut srcset : "url 480w, url 1280w, url 2048w" */
  srcset: string;
  miniature: string;
  largeur: number | null;
  hauteur: number | null;
  texteAlt: string;
  legende: string;
  ordre: number;
  actif: boolean;
}

/**
 * Photos et vidéos du site. Une photo envoyée est redressée (orientation du téléphone),
 * débarrassée de ses métadonnées (GPS…), convertie en WebP et déclinée en 3 tailles
 * pour que le site reste rapide sur mobile.
 */
@Injectable()
export class MediasService {
  private readonly logger = new Logger(MediasService.name);
  readonly stockage: Stockage = creerStockage();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Contrôle le fichier, crée ses variantes, les dépose dans le stockage puis enregistre le média. */
  async televerser(
    fichier: FichierRecu | undefined,
    meta: { emplacement: EmplacementMedia; zoneId?: string; typeEvenementId?: string; texteAlt?: string; legende?: string },
    u: JetonPersonnel,
  ) {
    if (!fichier) throw new BadRequestException('Aucun fichier reçu');
    if (meta.emplacement === EmplacementMedia.ZONE && !meta.zoneId) throw new BadRequestException('Choisissez la zone de la photo');
    if (meta.emplacement === EmplacementMedia.TYPE_EVENEMENT && !meta.typeEvenementId) throw new BadRequestException("Choisissez le type d'événement");

    const debutTraitement = Date.now();
    const base = `medias/${new Date().toISOString().slice(0, 7).replace('-', '/')}/${randomUUID()}`;
    let donnees: Omit<Prisma.MediaUncheckedCreateInput, 'emplacement' | 'ordre'>;

    if (IMAGES.includes(fichier.mimetype)) {
      if (fichier.size > TAILLE_MAX_IMAGE) throw new BadRequestException('Photo trop lourde (15 Mo maximum)');
      let image: sharp.Sharp;
      try {
        image = sharp(fichier.buffer, { failOn: 'error' }).rotate();
        await image.metadata();
      } catch (e) {
        this.logger.warn(`Image illisible (${fichier.mimetype}, ${fichier.size} octets) : ${(e as Error).message}`);
        if (/hei[cf]/.test(fichier.mimetype)) {
          throw new BadRequestException('Photo HEIC (iPhone) non prise en charge : envoyez-la en JPEG (Réglages › Appareil photo › Formats › « Le plus compatible »)');
        }
        throw new BadRequestException("Ce fichier n'est pas une image lisible");
      }
      const variantes: Partial<Record<NomVariante, { cle: string; largeur: number; hauteur: number }>> = {};
      for (const [nom, largeurMax] of Object.entries(VARIANTES) as [NomVariante, number][]) {
        const { data, info } = await image
          .clone()
          .resize({ width: largeurMax, withoutEnlargement: true })
          .webp({ quality: nom === 'thumb' ? 70 : 80 })
          .toBuffer({ resolveWithObject: true });
        const cle = `${base}-${nom}.webp`;
        await this.stockage.deposer(cle, data, 'image/webp');
        variantes[nom] = { cle, largeur: info.width, hauteur: info.height };
      }
      const grande = variantes.large!;
      donnees = {
        type: TypeMedia.IMAGE,
        cle: grande.cle,
        variantes: variantes as Prisma.InputJsonValue,
        mime: 'image/webp',
        taille: fichier.size,
        largeur: grande.largeur,
        hauteur: grande.hauteur,
      };
    } else if (VIDEOS[fichier.mimetype]) {
      if (meta.emplacement !== EmplacementMedia.HERO && meta.emplacement !== EmplacementMedia.GALERIE) {
        throw new BadRequestException("Les vidéos sont acceptées pour l'accueil et la galerie uniquement");
      }
      if (fichier.size > TAILLE_MAX_VIDEO) throw new BadRequestException('Vidéo trop lourde (80 Mo maximum)');
      const cle = `${base}.${VIDEOS[fichier.mimetype]}`;
      await this.stockage.deposer(cle, fichier.buffer, fichier.mimetype);
      donnees = { type: TypeMedia.VIDEO, cle, mime: fichier.mimetype, taille: fichier.size };
    } else {
      throw new BadRequestException('Format non accepté : JPG, PNG, WEBP, HEIC pour les photos ; MP4 ou WEBM pour les vidéos');
    }

    const ordre = await this.prisma.media.count({ where: { emplacement: meta.emplacement, zoneId: meta.zoneId ?? null } });
    const media = await this.prisma.media.create({
      data: {
        ...donnees,
        emplacement: meta.emplacement,
        zoneId: meta.zoneId || null,
        typeEvenementId: meta.typeEvenementId || null,
        texteAlt: meta.texteAlt?.trim() ?? '',
        legende: meta.legende?.trim() ?? '',
        ordre,
        creeParId: u.sub,
      },
    });
    await this.audit.tracer(null, { utilisateurId: u.sub, action: 'AJOUT_MEDIA', entite: 'Media', entiteId: media.id, apres: { emplacement: media.emplacement, cle: media.cle } });
    this.logger.log(`Média ${court(media.id)} ajouté (${media.type}, ${Math.round(fichier.size / 1024)} Ko reçus, ${Date.now() - debutTraitement} ms)`);
    return this.versPublic(media);
  }

  /** Modifie le texte, la visibilité ou l'emplacement d'un média. */
  async modifier(id: string, d: { texteAlt?: string; legende?: string; actif?: boolean; zoneId?: string | null; emplacement?: EmplacementMedia }, u: JetonPersonnel) {
    const m = await this.prisma.media.update({ where: { id }, data: d });
    await this.audit.tracer(null, { utilisateurId: u.sub, action: 'MODIFICATION_MEDIA', entite: 'Media', entiteId: id, apres: d });
    return this.versPublic(m);
  }

  /** Nouvel ordre d'affichage : la liste d'identifiants dans l'ordre voulu. */
  async reordonner(ids: string[], u: JetonPersonnel) {
    await this.prisma.$transaction(ids.map((id, ordre) => this.prisma.media.update({ where: { id }, data: { ordre } })));
    await this.audit.tracer(null, { utilisateurId: u.sub, action: 'ORDRE_MEDIAS', entite: 'Media', apres: ids });
    return { ok: true };
  }

  /** Supprime le média en base, puis tous ses fichiers. */
  async supprimer(id: string, u: JetonPersonnel) {
    const m = await this.prisma.media.findUnique({ where: { id } });
    if (!m) throw new NotFoundException('Média introuvable');
    await this.prisma.media.delete({ where: { id } });
    const cles = new Set<string>([m.cle, ...Object.values((m.variantes ?? {}) as Record<string, { cle: string }>).map((v) => v.cle)]);
    await Promise.all([...cles].map((c) => this.stockage.supprimer(c)));
    await this.audit.tracer(null, { utilisateurId: u.sub, action: 'SUPPRESSION_MEDIA', entite: 'Media', entiteId: id, avant: { cle: m.cle } });
    return { ok: true };
  }

  /** Médias d'un emplacement, dans l'ordre d'affichage. */
  async liste(emplacement?: EmplacementMedia, inclureInactifs = true) {
    const medias = await this.prisma.media.findMany({
      where: { ...(emplacement ? { emplacement } : {}), ...(inclureInactifs ? {} : { actif: true }) },
      orderBy: [{ emplacement: 'asc' }, { ordre: 'asc' }, { createdAt: 'asc' }],
    });
    return medias.map((m) => this.versPublic(m));
  }

  /** Photos visibles, regroupées par espace. */
  async parZone(): Promise<Record<string, MediaPublic[]>> {
    const medias = await this.liste(EmplacementMedia.ZONE, false);
    const groupe: Record<string, MediaPublic[]> = {};
    for (const m of medias) if (m.zoneId) (groupe[m.zoneId] ??= []).push(m);
    return groupe;
  }

  /** Forme envoyée au site : adresses complètes et srcset. */
  versPublic(m: Media): MediaPublic {
    const v = (m.variantes ?? {}) as Partial<Record<NomVariante, { cle: string; largeur: number }>>;
    const tailles = (Object.keys(VARIANTES) as NomVariante[]).filter((n) => v[n]);
    return {
      id: m.id,
      type: m.type,
      emplacement: m.emplacement,
      zoneId: m.zoneId,
      typeEvenementId: m.typeEvenementId,
      url: this.stockage.url(v.large?.cle ?? m.cle),
      srcset: tailles.map((n) => `${this.stockage.url(v[n]!.cle)} ${v[n]!.largeur}w`).join(', '),
      miniature: this.stockage.url(v.thumb?.cle ?? m.cle),
      largeur: m.largeur,
      hauteur: m.hauteur,
      texteAlt: m.texteAlt,
      legende: m.legende,
      ordre: m.ordre,
      actif: m.actif,
    };
  }
}
