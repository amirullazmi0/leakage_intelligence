import { Injectable } from '@nestjs/common';
import { IssueType, ReviewStatus } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { IssueExtraction } from '../ai-processing/interfaces/ai-extraction-result.interface';

@Injectable()
export class IssuesService {
    constructor(private readonly prismaService: PrismaService) {}

    async createFromExtraction(input: {
        rawMessageId: string;
        issue: IssueExtraction;
        reportedBy?: string;
        confidenceScore: number;
        requiresReview: boolean;
    }) {
        return this.prismaService.operationalIssue.create({
            data: {
                issueType: this.toIssueType(input.issue.issueType),
                description: input.issue.description,
                status: 'OPEN',
                reviewStatus: input.requiresReview
                    ? ReviewStatus.PENDING_REVIEW
                    : ReviewStatus.APPROVED,
                imageProofUrl: input.issue.imageProofUrl,
                reportedBy: input.reportedBy,
                rawMessageId: input.rawMessageId,
                createdBy: 'SYSTEM',
            },
        });
    }

    async listUnresolvedIssues() {
        return this.prismaService.operationalIssue.findMany({
            where: {
                status: {
                    not: 'RESOLVED',
                },
                deletedAt: null,
            },
            orderBy: {
                createdAt: 'asc',
            },
        });
    }

    private toIssueType(issueType?: string) {
        switch (issueType) {
            case IssueType.GAS:
                return IssueType.GAS;
            case IssueType.BAHAN:
                return IssueType.BAHAN;
            case IssueType.QRIS:
                return IssueType.QRIS;
            default:
                return IssueType.LAINNYA;
        }
    }
}
