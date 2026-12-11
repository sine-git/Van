import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SiteContentDocument = HydratedDocument<SiteContent>;

@Schema({ _id: false })
export class GalleryItem {
  @Prop({ required: true })
  id: string;

  @Prop({ required: true })
  url: string;

  @Prop({ default: '' })
  caption: string;
}

@Schema({ timestamps: true, collection: 'site_contents' })
export class SiteContent {
  @Prop({ required: true, unique: true, default: 'main' })
  key: string;

  @Prop({ default: 'KALABAN ADÉKÉNÉ • BAMAKO, MALI' })
  heroEyebrow: string;

  @Prop({ default: "L'écrin d'exception pour vos événements inoubliables" })
  heroTitle: string;

  @Prop({
    default:
      "Mariages, baptêmes, galas, conférences ou shootings privés : découvrez les espaces modulables de Hawa Djeman Prestige, pensés pour allier raffinement, confort et sérénité.",
  })
  heroSubtitle: string;

  @Prop({ default: 'assets/media/hero-bg.mp4' })
  heroVideoUrl: string;

  @Prop({
    type: Object,
    default: {
      SALLE: '',
      JARDIN: '',
      SHOOTING: '',
    },
  })
  spaceImages: Record<string, string>;

  @Prop({ type: [GalleryItem], default: [] })
  gallery: GalleryItem[];
}

export const SiteContentSchema = SchemaFactory.createForClass(SiteContent);
