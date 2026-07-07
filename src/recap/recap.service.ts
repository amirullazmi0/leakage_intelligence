import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IssuesService } from '../issues/issues.service';
import { ReportsService } from '../reports/reports.service';
import { WhatsAppOutboundService } from '../whatsapp-outbound/whatsapp-outbound.service';

export interface DailyRecapMessage {
    target: string;
    reportDate: string;
    qrisTotal: number;
    cashTotal: number;
    revenueTotal: number;
    unresolvedIssues: Array<{
        issueType: string;
        description: string;
        status: string;
    }>;
    text: string;
}

@Injectable()
export class RecapService {
    private readonly logger = new Logger(RecapService.name);

    constructor(
        private readonly configService: ConfigService,
        private readonly reportsService: ReportsService,
        private readonly issuesService: IssuesService,
        private readonly whatsappOutboundService: WhatsAppOutboundService,
    ) {}

    async buildDailyRecap(reportDate: Date): Promise<DailyRecapMessage> {
        const totals = await this.reportsService.getDailyTotals(reportDate);
        const unresolvedIssues = await this.issuesService.listUnresolvedIssues();
        const target =
            this.configService.get<string>('WHATSAPP_RECAP_TARGET') ?? 'UNCONFIGURED_TARGET';

        const issueLines =
            unresolvedIssues.length === 0
                ? ['- Tidak ada kendala terbuka']
                : unresolvedIssues.map(
                      (issue) =>
                          `- [${issue.issueType}] ${issue.description ?? 'Tanpa deskripsi'} (${issue.status})`,
                  );

        return {
            target,
            reportDate: totals.reportDate,
            qrisTotal: totals.qrisTotal,
            cashTotal: totals.cashTotal,
            revenueTotal: totals.revenueTotal,
            unresolvedIssues: unresolvedIssues.map((issue) => ({
                issueType: issue.issueType,
                description: issue.description ?? 'Tanpa deskripsi',
                status: issue.status,
            })),
            text: [
                `Rekap Operasional ${totals.reportDate}`,
                `QRIS: ${totals.qrisTotal}`,
                `Cash: ${totals.cashTotal}`,
                `Total Revenue: ${totals.revenueTotal}`,
                '',
                'Kendala Pending:',
                ...issueLines,
            ].join('\n'),
        };
    }

    async sendDailyRecap(reportDate: Date) {
        const recapMessage = await this.buildDailyRecap(reportDate);

        if (recapMessage.target === 'UNCONFIGURED_TARGET') {
            this.logger.warn(
                'Skipping daily recap delivery because WHATSAPP_RECAP_TARGET is not configured',
            );
            return recapMessage;
        }

        await this.whatsappOutboundService.sendMessage({
            target: recapMessage.target,
            text: recapMessage.text,
        });

        return recapMessage;
    }
}
