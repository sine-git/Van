import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PaymentMethod } from '../schemas/payment.schema';

export class InitiateMobileMoneyDto {
  @IsString()
  reservationId: string;

  @IsInt()
  @Min(1000)
  amount: number;

  @IsEnum([PaymentMethod.ORANGE_MONEY, PaymentMethod.MOOV_MONEY, PaymentMethod.WAVE])
  method: PaymentMethod.ORANGE_MONEY | PaymentMethod.MOOV_MONEY | PaymentMethod.WAVE;

  @IsString()
  payerPhone: string;
}

export class RecordManualPaymentDto {
  @IsString()
  reservationId: string;

  @IsInt()
  @Min(1000)
  amount: number;

  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ConfirmSimulatorWebhookDto {
  @IsString()
  providerReference: string;

  @IsEnum(['SUCCEEDED', 'FAILED'])
  status: 'SUCCEEDED' | 'FAILED';
}
