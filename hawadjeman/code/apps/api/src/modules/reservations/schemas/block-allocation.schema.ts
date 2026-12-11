import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type BlockAllocationDocument = HydratedDocument<BlockAllocation>;

@Schema({ timestamps: true, collection: 'block_allocations' })
export class BlockAllocation {
  @Prop({ type: Types.ObjectId, ref: 'Space', required: true })
  spaceId: Types.ObjectId;

  @Prop({ required: true })
  spaceCode: string;

  @Prop({ type: Types.ObjectId, ref: 'Reservation', required: true, index: true })
  reservationId: Types.ObjectId;

  @Prop({ required: true })
  date: string; // YYYY-MM-DD

  @Prop({ default: 'FULL_DAY' })
  slotKey: string;

  @Prop({ enum: ['LOCKED', 'CONFIRMED'], default: 'LOCKED' })
  status: 'LOCKED' | 'CONFIRMED';

  // Index TTL : libère automatiquement le bloc si le paiement expire
  @Prop({ type: Date, default: null })
  expiresAt?: Date | null;
}

export const BlockAllocationSchema = SchemaFactory.createForClass(BlockAllocation);

BlockAllocationSchema.index(
  { spaceId: 1, date: 1, slotKey: 1 },
  { unique: true, name: 'unique_space_date_slot' },
);
BlockAllocationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'ttl_lock_expiration' },
);
