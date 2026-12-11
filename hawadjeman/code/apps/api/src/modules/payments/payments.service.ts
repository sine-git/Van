import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Payment, PaymentDocument, PaymentStatus } from './schemas/payment.schema';
import {
  ConfirmSimulatorWebhookDto,
  InitiateMobileMoneyDto,
  RecordManualPaymentDto,
} from './dto/payment.dto';
import { ReservationsService } from '../reservations/reservations.service';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Payment.name)
    private readonly paymentModel: Model<PaymentDocument>,
    private readonly reservationsService: ReservationsService,
  ) {}

  async initiateMobileMoney(dto: InitiateMobileMoneyDto) {
    const reservation = await this.reservationsService.findById(dto.reservationId);
    const providerReference = `MM-${dto.method}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const payment = await this.paymentModel.create({
      reservationId: reservation._id,
      amount: dto.amount,
      method: dto.method,
      provider: 'simulator', // Prêt à être remplacé par CinetPay / PayDunya / Wave API
      providerReference,
      status: PaymentStatus.INITIATED,
      payerPhone: dto.payerPhone,
    });

    return {
      payment,
      instructions: `Demande ${dto.method} initiée vers ${dto.payerPhone} pour ${dto.amount.toLocaleString('fr-FR')} FCFA (Mode simulateur local).`,
    };
  }

  async handleSimulatorWebhook(dto: ConfirmSimulatorWebhookDto) {
    const payment = await this.paymentModel
      .findOne({ providerReference: dto.providerReference })
      .exec();
    if (!payment) {
      throw new NotFoundException('Transaction introuvable');
    }

    if (payment.status === PaymentStatus.SUCCEEDED) {
      return { payment, alreadyProcessed: true };
    }

    payment.status =
      dto.status === 'SUCCEEDED' ? PaymentStatus.SUCCEEDED : PaymentStatus.FAILED;
    if (dto.status === 'SUCCEEDED') {
      payment.paidAt = new Date();
    }
    await payment.save();

    let reservation = null;
    if (dto.status === 'SUCCEEDED') {
      reservation = await this.reservationsService.applyPaymentAmount(
        payment.reservationId.toString(),
        payment.amount,
      );
    }

    return { payment, reservation };
  }

  async recordManualPayment(dto: RecordManualPaymentDto) {
    const reservation = await this.reservationsService.findById(dto.reservationId);
    const providerReference = `MAN-${dto.method}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const payment = await this.paymentModel.create({
      reservationId: reservation._id,
      amount: dto.amount,
      method: dto.method,
      provider: 'manual',
      providerReference,
      status: PaymentStatus.SUCCEEDED,
      paidAt: new Date(),
      notes: dto.notes || '',
    });

    const updatedReservation = await this.reservationsService.applyPaymentAmount(
      reservation._id.toString(),
      dto.amount,
    );

    return { payment, reservation: updatedReservation };
  }

  async findByReservation(reservationId: string) {
    return this.paymentModel
      .find({ reservationId: new Types.ObjectId(reservationId) })
      .sort({ createdAt: -1 })
      .exec();
  }
}
