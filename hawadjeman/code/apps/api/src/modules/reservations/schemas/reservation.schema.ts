import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ReservationDocument = HydratedDocument<Reservation>;

export enum ReservationStatus {
  PENDING_PAYMENT = 'PENDING_PAYMENT',
  DEPOSIT_PAID = 'DEPOSIT_PAID',
  FULLY_PAID = 'FULLY_PAID',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Schema({ _id: false })
export class CateringOption {
  @Prop({ default: false })
  enabled: boolean;

  @Prop({ default: 0, min: 0 })
  guestCount: number;

  @Prop({ default: 0, min: 0 })
  pricePerGuest: number;

  @Prop({ default: 0, min: 0 })
  total: number;
}

@Schema({ _id: false })
export class EquipmentCheckItem {
  @Prop({ required: true })
  key: string;

  @Prop({ required: true })
  label: string;

  @Prop({ default: true })
  applicable: boolean;

  @Prop({ default: false })
  checked: boolean;
}

@Schema({ timestamps: true, collection: 'reservations' })
export class Reservation {
  @Prop({ required: true, unique: true, index: true })
  reference: string;

  @Prop({ type: Types.ObjectId, ref: 'Client', required: true })
  clientId: Types.ObjectId;

  @Prop({ required: true })
  clientName: string;

  @Prop({ required: true })
  clientPhone: string;

  @Prop({ required: true, trim: true })
  eventType: string;

  @Prop({ required: true, index: true })
  eventDate: string; // YYYY-MM-DD

  @Prop({ default: '09:00' })
  startTime: string;

  @Prop({ default: '23:00' })
  endTime: string;

  @Prop({ default: 0, min: 0 })
  guestCount: number;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Space' }], required: true })
  spaceIds: Types.ObjectId[];

  @Prop({ type: [String], default: [] })
  spaceCodes: string[];

  @Prop({ required: true, min: 0 })
  spacesSubtotal: number;

  @Prop({ type: CateringOption, default: () => ({}) })
  catering: CateringOption;

  @Prop({ type: [EquipmentCheckItem], default: [] })
  equipmentChecklist: EquipmentCheckItem[];

  @Prop({ required: true, min: 0 })
  totalAmount: number;

  @Prop({ required: true, min: 0 })
  depositRequired: number; // 50% du total

  @Prop({ default: 0, min: 0 })
  amountPaid: number;

  @Prop({ required: true, min: 0 })
  balanceDue: number;

  @Prop()
  depositReceivedAt?: Date;

  @Prop({
    type: String,
    enum: Object.values(ReservationStatus),
    default: ReservationStatus.PENDING_PAYMENT,
    index: true,
  })
  status: ReservationStatus;

  @Prop({ default: '' })
  notes: string;
}

export const ReservationSchema = SchemaFactory.createForClass(Reservation);
