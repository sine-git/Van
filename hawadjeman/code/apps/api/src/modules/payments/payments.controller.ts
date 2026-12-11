import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import {
  ConfirmSimulatorWebhookDto,
  InitiateMobileMoneyDto,
  RecordManualPaymentDto,
} from './dto/payment.dto';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('mobile-money/initiate')
  initiateMobileMoney(@Body() dto: InitiateMobileMoneyDto) {
    return this.paymentsService.initiateMobileMoney(dto);
  }

  @Post('webhook/simulator')
  confirmSimulator(@Body() dto: ConfirmSimulatorWebhookDto) {
    return this.paymentsService.handleSimulatorWebhook(dto);
  }

  @Post('manual')
  recordManual(@Body() dto: RecordManualPaymentDto) {
    return this.paymentsService.recordManualPayment(dto);
  }

  @Get('reservation/:reservationId')
  findByReservation(@Param('reservationId') reservationId: string) {
    return this.paymentsService.findByReservation(reservationId);
  }
}
