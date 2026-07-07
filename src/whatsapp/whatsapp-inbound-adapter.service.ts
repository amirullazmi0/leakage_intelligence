import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GenericWhatsAppWebhookDto } from './dto/generic-whatsapp-webhook.dto';
import { NormalizedWhatsAppMessage } from './interfaces/normalized-whatsapp-message.interface';

@Injectable()
export class WhatsAppInboundAdapterService {
    constructor(private readonly configService: ConfigService) {}

    verifyInbound(headers: Record<string, string | string[] | undefined>) {
        const expectedToken = this.configService.get<string>('WHATSAPP_WEBHOOK_TOKEN');

        if (!expectedToken) {
            return;
        }

        const headerValue = headers['x-webhook-token'];
        const actualToken = Array.isArray(headerValue) ? headerValue[0] : headerValue;

        if (actualToken !== expectedToken) {
            throw new UnauthorizedException('Invalid webhook token');
        }
    }

    normalize(payload: GenericWhatsAppWebhookDto): NormalizedWhatsAppMessage {
        return {
            messageId: payload.messageId,
            senderName: payload.senderName,
            senderPhone: payload.senderPhone,
            text: payload.text,
            imageUrl: payload.imageUrl,
            receivedAt: payload.receivedAt ?? new Date().toISOString(),
        };
    }
}
