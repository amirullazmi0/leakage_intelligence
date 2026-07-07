import { Module } from '@nestjs/common';
import { WhatsAppOutboundService } from './whatsapp-outbound.service';

@Module({
    providers: [WhatsAppOutboundService],
    exports: [WhatsAppOutboundService],
})
export class WhatsAppOutboundModule {}
