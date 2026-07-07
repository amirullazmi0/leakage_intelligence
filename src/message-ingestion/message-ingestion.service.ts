import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queue/queue.service';
import { NormalizedWhatsAppMessage } from '../whatsapp/interfaces/normalized-whatsapp-message.interface';

@Injectable()
export class MessageIngestionService {
    private readonly logger = new Logger(MessageIngestionService.name);

    constructor(
        private readonly prismaService: PrismaService,
        private readonly queueService: QueueService,
    ) {}

    async ingest(message: NormalizedWhatsAppMessage) {
        try {
            const rawMessage = await this.prismaService.rawWhatsAppMessage.create({
                data: {
                    messageId: message.messageId,
                    senderName: message.senderName,
                    senderPhone: message.senderPhone,
                    messageText: message.text,
                    imageUrl: message.imageUrl,
                    createdAt: new Date(message.receivedAt),
                    createdBy: message.senderName ?? message.senderPhone ?? 'SYSTEM',
                },
            });

            await this.queueService.enqueueRawMessageProcessing(rawMessage.id);

            return {
                accepted: true,
                deduplicated: false,
                rawMessageId: rawMessage.id,
            };
        } catch (error) {
            if (!this.isDuplicateMessageId(error)) {
                throw error;
            }

            const existingMessage = await this.prismaService.rawWhatsAppMessage.findUniqueOrThrow({
                where: {
                    messageId: message.messageId,
                },
            });

            this.logger.warn(`Duplicate WhatsApp message ignored: ${message.messageId}`);

            return {
                accepted: true,
                deduplicated: true,
                rawMessageId: existingMessage.id,
            };
        }
    }

    private isDuplicateMessageId(error: unknown) {
        return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
    }
}
