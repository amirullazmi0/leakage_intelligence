import { Injectable } from '@nestjs/common';
import { ReviewStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { SalesExtraction } from '../ai-processing/interfaces/ai-extraction-result.interface';

@Injectable()
export class ReportsService {
    constructor(private readonly prismaService: PrismaService) {}

    async createFromExtraction(input: {
        rawMessageId: string;
        sales: SalesExtraction;
        confidenceScore: number;
        requiresReview: boolean;
    }) {
        return this.prismaService.dailyReport.create({
            data: {
                reportDate: new Date(
                    input.sales.reportDate ?? new Date().toISOString().slice(0, 10),
                ),
                qrisAmount: input.sales.qrisAmount ?? 0,
                cashAmount: input.sales.cashAmount ?? 0,
                totalRevenue:
                    input.sales.totalRevenue ??
                    (input.sales.qrisAmount ?? 0) + (input.sales.cashAmount ?? 0),
                aiConfidenceScore: input.confidenceScore,
                reviewStatus: input.requiresReview
                    ? ReviewStatus.PENDING_REVIEW
                    : ReviewStatus.APPROVED,
                rawMessageId: input.rawMessageId,
                createdBy: 'SYSTEM',
            },
        });
    }

    async getDailyTotals(reportDate: Date) {
        const normalizedDate = new Date(reportDate.toISOString().slice(0, 10));
        const totals = await this.prismaService.dailyReport.aggregate({
            where: {
                reportDate: normalizedDate,
                deletedAt: null,
            },
            _sum: {
                qrisAmount: true,
                cashAmount: true,
                totalRevenue: true,
            },
        });

        return {
            reportDate: normalizedDate.toISOString().slice(0, 10),
            qrisTotal: Number(totals._sum.qrisAmount ?? 0),
            cashTotal: Number(totals._sum.cashAmount ?? 0),
            revenueTotal: Number(totals._sum.totalRevenue ?? 0),
        };
    }
}
