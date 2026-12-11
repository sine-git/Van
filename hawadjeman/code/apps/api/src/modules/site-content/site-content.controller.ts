import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { SiteContentService } from './site-content.service';
import { AddGalleryItemDto, UpdateSiteContentDto } from './dto/site-content.dto';

const UPLOADS_DIR = join(process.cwd(), 'uploads');

function ensureUploadsDir() {
  if (!existsSync(UPLOADS_DIR)) {
    mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

@Controller('site-content')
export class SiteContentController {
  constructor(private readonly siteContentService: SiteContentService) {}

  @Get()
  getContent() {
    return this.siteContentService.getContent();
  }

  @Patch()
  updateContent(@Body() body: UpdateSiteContentDto) {
    return this.siteContentService.updateContent(body);
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (_req, _file, cb) => {
          ensureUploadsDir();
          cb(null, UPLOADS_DIR);
        },
        filename: (_req, file, cb) => {
          const unique = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
          cb(null, `${unique}${extname(file.originalname).toLowerCase()}`);
        },
      }),
      limits: { fileSize: 35 * 1024 * 1024 }, // 35 Mo max (vidéo ou image HD)
      fileFilter: (_req, file, cb) => {
        const allowed = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/;
        if (!allowed.test(file.mimetype)) {
          return cb(
            new BadRequestException(
              'Format non supporté. Utilisez JPG, PNG, WEBP, MP4 ou WEBM.',
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  uploadMedia(@UploadedFile() file: any) {
    if (!file) {
      throw new BadRequestException('Aucun fichier reçu');
    }
    return {
      url: `/uploads/${file.filename}`,
      filename: file.filename,
      mimetype: file.mimetype,
      size: file.size,
    };
  }

  @Post('gallery')
  addGallery(@Body() body: AddGalleryItemDto) {
    return this.siteContentService.addGalleryItem(body.url, body.caption || '');
  }

  @Delete('gallery/:id')
  removeGallery(@Param('id') id: string) {
    return this.siteContentService.removeGalleryItem(id);
  }
}
