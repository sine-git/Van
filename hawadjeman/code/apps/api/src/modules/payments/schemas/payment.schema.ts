import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type PaymentDocument = HydratedDocument<Payment>;

export enum PaymentMethod {
  ORANGE_MONEY = 'ORANGE_MONEY',
  MOOV_MONEY = 'MOOV_MONEY',
  WAVE = 'WAVE',
  CASH = 'CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CHECK = 'CHECK',
}

export enum PaymentStatus {
  INITIATED = 'INITIATED',
  SUCCEEDED = 'SUCCEEDED',
  FAILED = 'FAILED',
}

@Schema({ timestamps: true, collection: 'payments' })
export class Payment {
  @Prop({ type: Types.ObjectId, ref: 'Reservation', required: true, index: true })
  reservationId: Types.ObjectId;

  @Prop({ required: true, min: 1 })
  amount: number; // En FCFA

  @Prop({ type: String, enum: Object.values(PaymentMethod), required: true })
  method: PaymentMethod;

  @Prop({ default: 'simulator' })
  provider: string;

  @Prop({ required: true, unique: true })
  providerReference: string;

  @Prop({
    type: String,
    enum: Object.values(PaymentStatus),
    default: PaymentStatus.INITIATED,
  })
  status: PaymentStatus;

  @Prop()
  payerPhone?: string;

  @Prop()
  paidAt?: Date;

  @Prop({ default: '' })
  notes?: string;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);
