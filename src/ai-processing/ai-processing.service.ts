import { Injectable, Logger } from '@nestjs/common';
import { RawWhatsAppMessage } from '../../generated/prisma/client';
import {
    AiExtractionResult,
    ExtractionIntent,
    IssueTypeValue,
    SalesExtraction,
} from './interfaces/ai-extraction-result.interface';

interface ExtractableRawMessage {
    id: string;
    createdAt: Date;
    messageText: string | null;
    imageUrl: string | null;
}

@Injectable()
export class AiProcessingService {
    private readonly logger = new Logger(AiProcessingService.name);

    async extract(
        rawMessage: Pick<RawWhatsAppMessage, 'id' | 'createdAt' | 'messageText' | 'imageUrl'>,
    ): Promise<AiExtractionResult> {
        const result = this.extractHeuristically(rawMessage);

        this.logger.log(
            `Extracted ${result.intent} intent from raw message ${rawMessage.id} with confidence ${result.confidenceScore.toFixed(2)}`,
        );

        return result;
    }

    private extractHeuristically(rawMessage: ExtractableRawMessage): AiExtractionResult {
        const text = (rawMessage.messageText ?? '').trim();

        if (!text && rawMessage.imageUrl) {
            return {
                intent: 'unknown',
                confidenceScore: 0.2,
                requiresReview: true,
            };
        }

        if (!text) {
            return {
                intent: 'unknown',
                confidenceScore: 0,
                requiresReview: true,
            };
        }

        const sales = this.extractSales(text, rawMessage.createdAt);
        const issue = this.extractIssue(text, rawMessage.imageUrl ?? undefined);

        const hasSales = Boolean(sales);
        const hasIssue = Boolean(issue);

        let intent: ExtractionIntent = 'unknown';

        if (hasSales && hasIssue) {
            intent = 'mixed';
        } else if (hasSales) {
            intent = 'sales';
        } else if (hasIssue) {
            intent = 'issue';
        }

        const confidenceScore = this.calculateConfidence({
            hasSales,
            hasIssue,
            hasImage: Boolean(rawMessage.imageUrl),
            sales,
            text,
        });

        return {
            intent,
            confidenceScore,
            requiresReview: confidenceScore < 0.75,
            sales,
            issue,
        };
    }

    private extractSales(text: string, createdAt: Date): SalesExtraction | undefined {
        const normalized = text.toLowerCase();
        const hasSalesKeywords = /qris|cash|tunai|pemasukan|penjualan|omzet|revenue/.test(
            normalized,
        );

        if (!hasSalesKeywords) {
            return undefined;
        }

        const qrisAmount = this.findAmountAfterKeyword(normalized, ['qris']);
        const cashAmount = this.findAmountAfterKeyword(normalized, ['cash', 'tunai']);
        const totalAmount = this.findAmountAfterKeyword(normalized, [
            'total',
            'omzet',
            'pemasukan',
            'penjualan',
            'revenue',
        ]);

        if (qrisAmount === undefined && cashAmount === undefined && totalAmount === undefined) {
            return undefined;
        }

        const totalRevenue = totalAmount ?? (qrisAmount ?? 0) + (cashAmount ?? 0);

        return {
            reportDate: createdAt.toISOString().slice(0, 10),
            qrisAmount: qrisAmount ?? 0,
            cashAmount: cashAmount ?? 0,
            totalRevenue,
        };
    }

    private extractIssue(
        text: string,
        imageUrl?: string,
    ): { issueType: IssueTypeValue; description: string; imageProofUrl?: string } | undefined {
        const normalized = text.toLowerCase();
        const issueType = this.detectIssueType(normalized);

        if (!issueType) {
            return undefined;
        }

        return {
            issueType,
            description: text.trim(),
            imageProofUrl: imageUrl,
        };
    }

    private detectIssueType(text: string): IssueTypeValue | undefined {
        if (/gas|elpiji/.test(text)) {
            return 'GAS';
        }

        if (/bahan|stok|habis|kosong|ingredient/.test(text)) {
            return 'BAHAN';
        }

        if (/qris|barcode|scan|edc/.test(text) && /rusak|buram|mati|error|gagal/.test(text)) {
            return 'QRIS';
        }

        if (/kendala|masalah|rusak|error/.test(text)) {
            return 'LAINNYA';
        }

        return undefined;
    }

    private calculateConfidence(input: {
        hasSales: boolean;
        hasIssue: boolean;
        hasImage: boolean;
        sales?: SalesExtraction;
        text: string;
    }) {
        let score = 0.25;

        if (input.hasSales) {
            score += 0.25;
        }

        if (input.hasIssue) {
            score += 0.2;
        }

        if (input.sales?.qrisAmount !== undefined || input.sales?.cashAmount !== undefined) {
            score += 0.2;
        }

        if (input.hasImage) {
            score += 0.05;
        }

        if (input.text.length > 20) {
            score += 0.1;
        }

        return Math.min(1, Number(score.toFixed(2)));
    }

    private findAmountAfterKeyword(text: string, keywords: string[]) {
        for (const keyword of keywords) {
            const regex = new RegExp(
                `${keyword}[^\\d]{0,12}(\\d+[\\d.,]*\\s*(?:rb|ribu|jt|juta|k)?)`,
                'i',
            );
            const match = text.match(regex);

            if (match?.[1]) {
                return this.parseAmount(match[1]);
            }
        }

        return undefined;
    }

    private parseAmount(value: string) {
        const normalized = value.toLowerCase().replace(/\s+/g, '');

        let multiplier = 1;
        let digits = normalized;

        if (/(rb|ribu|k)$/.test(normalized)) {
            multiplier = 1_000;
            digits = normalized.replace(/(rb|ribu|k)$/, '');
        } else if (/(jt|juta)$/.test(normalized)) {
            multiplier = 1_000_000;
            digits = normalized.replace(/(jt|juta)$/, '');
        }

        const numeric = digits
            .replace(/[^\d.,]/g, '')
            .replace(/\./g, '')
            .replace(',', '.');
        const parsed = Number(numeric);

        if (Number.isNaN(parsed)) {
            return undefined;
        }

        return Number((parsed * multiplier).toFixed(2));
    }
}
