import { IsISO8601, IsOptional, IsString, IsUrl } from 'class-validator';

export class GenericWhatsAppWebhookDto {
    @IsString()
    messageId!: string;

    @IsOptional()
    @IsString()
    senderName?: string;

    @IsString()
    senderPhone!: string;

    @IsOptional()
    @IsString()
    text?: string;

    @IsOptional()
    @IsUrl()
    imageUrl?: string;

    @IsOptional()
    @IsISO8601()
    receivedAt?: string;
}
