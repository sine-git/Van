import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CateringDto {
  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  guestCount?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  pricePerGuest?: number;
}

export class CreateReservationDto {
  @IsString()
  clientName: string;

  @IsString()
  clientPhone: string;

  @IsOptional()
  @IsString()
  clientWhatsapp?: string;

  @IsOptional()
  @IsString()
  clientEmail?: string;

  @IsString()
  eventType: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'eventDate doit être au format YYYY-MM-DD',
  })
  eventDate: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  guestCount?: number;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  spaceCodes: string[];

  @IsOptional()
  @ValidateNested()
  @Type(() => CateringDto)
  catering?: CateringDto;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateChecklistDto {
  @IsArray()
  items: { key: string; checked: boolean }[];
}
