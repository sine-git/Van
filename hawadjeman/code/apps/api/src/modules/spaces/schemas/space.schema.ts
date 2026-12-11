import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SpaceDocument = HydratedDocument<Space>;

@Schema({ timestamps: true, collection: 'spaces' })
export class Space {
  @Prop({ required: true, unique: true, uppercase: true, trim: true })
  code: string; // SALLE, JARDIN, SHOOTING

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ required: true, min: 0 })
  basePrice: number; // En FCFA (XOF)

  @Prop({ default: 0, min: 0 })
  capacity: number;

  @Prop({ default: 'DAY', enum: ['DAY', 'SLOT'] })
  pricingMode: 'DAY' | 'SLOT';

  @Prop({ type: [String], default: [] })
  incompatibleCodes: string[]; // Configurable par le gestionnaire

  @Prop({ type: [String], default: [] })
  includedEquipments: string[];

  @Prop({ default: true })
  isActive: boolean;
}

export const SpaceSchema = SchemaFactory.createForClass(Space);
