export interface NormalizedWhatsAppMessage {
    messageId: string;
    senderName?: string;
    senderPhone: string;
    text?: string;
    imageUrl?: string;
    receivedAt: string;
}
