import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { NumerotationService } from './numerotation.service';
import { ParametresService } from './parametres.service';

@Global()
@Module({
  providers: [AuditService, NumerotationService, ParametresService],
  exports: [AuditService, NumerotationService, ParametresService],
})
export class CommonModule {}
