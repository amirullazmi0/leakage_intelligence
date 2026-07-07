import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface SendWhatsAppMessageInput {
    target: string;
    text: string;
}

@Injectable()
export class WhatsAppOutboundService {
    private readonly logger = new Logger(WhatsAppOutboundService.name);

    constructor(private readonly configService: ConfigService) {}

    async sendMessage(input: SendWhatsAppMessageInput) {
        const webhookUrl = this.configService.get<string>('WHATSAPP_OUTBOUND_URL');
        const bearerToken = this.configService.get<string>('WHATSAPP_OUTBOUND_TOKEN');

        if (!webhookUrl) {
            this.logger.warn(
                `Skipping outbound WhatsApp delivery for ${input.target} because WHATSAPP_OUTBOUND_URL is not configured`,
            );
            return;
        }

        await axios.post(
            webhookUrl,
            {
                to: input.target,
                text: input.text,
            },
            {
                headers: bearerToken
                    ? {
                          Authorization: `Bearer ${bearerToken}`,
                      }
                    : undefined,
            },
        );

        this.logger.log(`Sent outbound WhatsApp message to ${input.target}`);
    }
}
