import { Body, Controller, Headers, HttpCode, Post } from '@nestjs/common';
import { MessageIngestionService } from '../message-ingestion/message-ingestion.service';
import { GenericWhatsAppWebhookDto } from './dto/generic-whatsapp-webhook.dto';
import { WhatsAppInboundAdapterService } from './whatsapp-inbound-adapter.service';

@Controller('whatsapp')
export class WhatsAppController {
    constructor(
        private readonly adapterService: WhatsAppInboundAdapterService,
        private readonly messageIngestionService: MessageIngestionService,
    ) {}

    @Post('webhook')
    @HttpCode(202)
    async handleWebhook(
        @Headers() headers: Record<string, string | string[] | undefined>,
        @Body() payload: GenericWhatsAppWebhookDto,
    ) {
        this.adapterService.verifyInbound(headers);

        const normalizedMessage = this.adapterService.normalize(payload);

        return this.messageIngestionService.ingest(normalizedMessage);
    }
}
