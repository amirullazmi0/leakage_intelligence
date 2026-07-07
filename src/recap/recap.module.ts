import { Module } from '@nestjs/common';
import { IssuesModule } from '../issues/issues.module';
import { ReportsModule } from '../reports/reports.module';
import { WhatsAppOutboundModule } from '../whatsapp-outbound/whatsapp-outbound.module';
import { RecapService } from './recap.service';

@Module({
    imports: [ReportsModule, IssuesModule, WhatsAppOutboundModule],
    providers: [RecapService],
    exports: [RecapService],
})
export class RecapModule {}
