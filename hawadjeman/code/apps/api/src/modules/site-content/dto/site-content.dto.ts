import { IsObject, IsOptional, IsString } from 'class-validator';

export class UpdateSiteContentDto {
  @IsOptional()
  @IsString()
  heroEyebrow?: string;

  @IsOptional()
  @IsString()
  heroTitle?: string;

  @IsOptional()
  @IsString()
  heroSubtitle?: string;

  @IsOptional()
  @IsString()
  heroVideoUrl?: string;

  @IsOptional()
  @IsObject()
  spaceImages?: Record<string, string>;
}

export class AddGalleryItemDto {
  @IsString()
  url: string;

  @IsOptional()
  @IsString()
  caption?: string;
}
