import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MoyenPaiement, NatureEncaissement, TypePrestataire } from '@prisma/client';

const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Numéro mobile money malien : 8 chiffres, sans espace ni indicatif. */
const NUMERO_PAYEUR = /^\d{8}$/;
const MESSAGE_NUMERO_PAYEUR = { message: 'Le numéro qui a payé doit contenir 8 chiffres' };

export class PrestataireDto {
  @IsEnum(TypePrestataire) type: TypePrestataire;
  @IsString() @IsNotEmpty() @MaxLength(120) nom: string;
  @IsString() @IsNotEmpty() @MaxLength(30) telephone: string;
  /** Tenue HAWA DJEMAN obligatoire, aucune publicité sans validation (RG-52). */
  @IsBoolean() engagementAccepte: boolean;
}

/** Ce qu'il faut pour chiffrer une réservation (devis). */
export class DemandeReservationDto {
  @IsUUID() typeEvenementId: string;
  @IsOptional() @IsUUID() creneauId?: string;
  @IsOptional() @IsUUID() zoneId?: string;
  @Matches(DATE, { message: 'date au format AAAA-MM-JJ' }) date: string;
  @Matches(HEURE, { message: 'heureDebut au format HH:mm' }) heureDebut: string;
  @Matches(HEURE, { message: 'heureFin au format HH:mm' }) heureFin: string;
  @IsInt() @Min(1) nbPersonnes: number;
  @IsOptional() @IsUUID() formuleDecoId?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsUUID('all', { each: true }) optionIds?: string[];
  @IsOptional() @IsString() @MaxLength(120) libelleEvenement?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => PrestataireDto)
  prestataires?: PrestataireDto[];
}

export class ClientDto {
  @IsString() @IsNotEmpty() @MaxLength(30) telephone: string;
  @IsString() @IsNotEmpty() @MaxLength(80) nom: string;
  @IsString() @IsNotEmpty() @MaxLength(80) prenom: string;
  @IsOptional() @IsEmail({}, { message: 'e-mail invalide' }) email?: string;
}

export class CreerReservationDto extends DemandeReservationDto {
  @ValidateNested() @Type(() => ClientDto) client: ClientDto;
  @IsBoolean() droitImage: boolean;
  @Equals(true, { message: 'Les conditions générales doivent être acceptées' }) cguAcceptees: boolean;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class PaiementGuichetDto {
  @IsEnum(MoyenPaiement) moyen: MoyenPaiement;
  @IsInt() @Min(1) montant: number;
  @IsOptional() @IsString() @MaxLength(80) referenceExterne?: string;
  /** Obligatoire pour Orange Money, Moov Money et Wave (contrôlé dans ComptesService). */
  @IsOptional() @Matches(NUMERO_PAYEUR, MESSAGE_NUMERO_PAYEUR) telephonePayeur?: string;
}

export class PaiementCautionDto {
  @IsEnum(MoyenPaiement) moyen: MoyenPaiement;
  @IsOptional() @IsString() @MaxLength(80) referenceExterne?: string;
  /** Obligatoire pour Orange Money, Moov Money et Wave (contrôlé dans ComptesService). */
  @IsOptional() @Matches(NUMERO_PAYEUR, MESSAGE_NUMERO_PAYEUR) telephonePayeur?: string;
}

export class CreerReservationGuichetDto extends CreerReservationDto {
  @ValidateNested() @Type(() => PaiementGuichetDto) paiement: PaiementGuichetDto;
  @IsOptional() @ValidateNested() @Type(() => PaiementCautionDto) paiementCaution?: PaiementCautionDto;
}

export class CreerReservationEnLigneDto extends CreerReservationDto {
  @IsIn(['MOBILE_MONEY', 'VIREMENT']) mode: 'MOBILE_MONEY' | 'VIREMENT';
}

export class EncaissementDto {
  @IsIn([NatureEncaissement.SOLDE, NatureEncaissement.CAUTION, NatureEncaissement.TOTAL])
  nature: NatureEncaissement;
  @IsEnum(MoyenPaiement) moyen: MoyenPaiement;
  @IsInt() @Min(1) montant: number;
  @IsOptional() @IsString() @MaxLength(80) referenceExterne?: string;
  /** Obligatoire pour Orange Money, Moov Money et Wave (contrôlé dans ComptesService). */
  @IsOptional() @Matches(NUMERO_PAYEUR, MESSAGE_NUMERO_PAYEUR) telephonePayeur?: string;
  @IsOptional() @IsString() @MaxLength(300) commentaire?: string;
}

export class RestitutionCautionDto {
  @IsInt() @Min(0) montantRetenu: number;
  @IsOptional() @IsString() @MaxLength(300) motif?: string;
  @IsEnum(MoyenPaiement) moyen: MoyenPaiement;
}

export class AnnulationDto {
  @IsString() @IsNotEmpty() @MaxLength(300) motif: string;
  /** Compter dans les annulations du client (signalement RG-41). */
  @IsBoolean() compterPourClient: boolean;
}

export class RemboursementDto {
  @IsInt() @Min(1) montant: number;
  @IsEnum(MoyenPaiement) moyen: MoyenPaiement;
  @IsString() @IsNotEmpty() @MaxLength(300) motif: string;
}

export class RemiseDto {
  @IsInt() @Min(1) montant: number;
  @IsString() @IsNotEmpty() @MaxLength(300) motif: string;
}

export class RechercheReservationsDto {
  @IsOptional() @Matches(DATE) du?: string;
  @IsOptional() @Matches(DATE) au?: string;
  @IsOptional() @IsString() statut?: string;
  @IsOptional() @IsString() @MaxLength(60) q?: string;
}
