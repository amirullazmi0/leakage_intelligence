import { Module } from '@nestjs/common';
import { MessageIngestionModule } from '../message-ingestion/message-ingestion.module';
import { WhatsAppController } from './whatsapp.controller';
import { WhatsAppInboundAdapterService } from './whatsapp-inbound-adapter.service';

@Module({
    imports: [MessageIngestionModule],
    controllers: [WhatsAppController],
    providers: [WhatsAppInboundAdapterService],
})
export class WhatsAppModule {}
