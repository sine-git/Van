import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SiteContent, SiteContentDocument } from './schemas/site-content.schema';

@Injectable()
export class SiteContentService {
  constructor(
    @InjectModel(SiteContent.name)
    private readonly contentModel: Model<SiteContentDocument>,
  ) {}

  async getContent(): Promise<SiteContentDocument> {
    let doc = await this.contentModel.findOne({ key: 'main' }).exec();
    if (!doc) {
      doc = await this.contentModel.create({ key: 'main' });
    }
    return doc;
  }

  async updateContent(payload: Partial<SiteContent>): Promise<SiteContentDocument> {
    const current = await this.getContent();
    if (payload.heroEyebrow !== undefined) current.heroEyebrow = payload.heroEyebrow;
    if (payload.heroTitle !== undefined) current.heroTitle = payload.heroTitle;
    if (payload.heroSubtitle !== undefined) current.heroSubtitle = payload.heroSubtitle;
    if (payload.heroVideoUrl !== undefined) current.heroVideoUrl = payload.heroVideoUrl;
    if (payload.spaceImages) {
      current.spaceImages = {
        ...(current.spaceImages || {}),
        ...payload.spaceImages,
      };
      current.markModified('spaceImages');
    }
    return current.save();
  }

  async addGalleryItem(url: string, caption = ''): Promise<SiteContentDocument> {
    const current = await this.getContent();
    const id = `gal-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    current.gallery.push({ id, url, caption });
    return current.save();
  }

  async removeGalleryItem(id: string): Promise<SiteContentDocument> {
    const current = await this.getContent();
    current.gallery = current.gallery.filter((item) => item.id !== id);
    return current.save();
  }
}
