import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ClientDocument = HydratedDocument<Client>;

@Schema({ timestamps: true, collection: 'clients' })
export class Client {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, trim: true, index: true })
  phone: string;

  @Prop({ trim: true })
  whatsapp?: string;

  @Prop({ trim: true, lowercase: true })
  email?: string;

  @Prop({ default: '' })
  notes?: string;
}

export const ClientSchema = SchemaFactory.createForClass(Client);
