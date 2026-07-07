import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConnectionOptions, Job, Queue, Worker } from 'bullmq';
import { AiProcessingService } from '../ai-processing/ai-processing.service';
import { IssuesService } from '../issues/issues.service';
import { PrismaService } from '../prisma/prisma.service';
import { RecapService } from '../recap/recap.service';
import { ReportsService } from '../reports/reports.service';
import {
    DAILY_RECAP_QUEUE,
    MESSAGE_PROCESSING_QUEUE,
    PROCESS_RAW_MESSAGE_JOB,
    SEND_DAILY_RECAP_JOB,
} from './queue.constants';

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(QueueService.name);
    private connection?: ConnectionOptions;
    private messageQueue?: Queue;
    private recapQueue?: Queue;
    private messageWorker?: Worker;
    private recapWorker?: Worker;

    constructor(
        private readonly configService: ConfigService,
        private readonly prismaService: PrismaService,
        private readonly aiProcessingService: AiProcessingService,
        private readonly reportsService: ReportsService,
        private readonly issuesService: IssuesService,
        private readonly recapService: RecapService,
    ) {}

    async onModuleInit() {
        const redisUrl = this.configService.get<string>('REDIS_URL');

        if (!redisUrl) {
            this.logger.warn(
                'REDIS_URL is not configured. Queue workers will stay offline until Redis is available.',
            );
            return;
        }

        this.connection = {
            url: redisUrl,
            maxRetriesPerRequest: null,
        };

        this.messageQueue = new Queue(MESSAGE_PROCESSING_QUEUE, {
            connection: this.connection,
        });
        this.recapQueue = new Queue(DAILY_RECAP_QUEUE, {
            connection: this.connection,
        });

        this.messageWorker = new Worker(
            MESSAGE_PROCESSING_QUEUE,
            async (job) => this.processJob(job),
            {
                connection: this.connection,
            },
        );
        this.recapWorker = new Worker(DAILY_RECAP_QUEUE, async (job) => this.processJob(job), {
            connection: this.connection,
        });

        await this.recapQueue.upsertJobScheduler(
            'daily-recap-17',
            {
                pattern: '0 17 * * *',
                tz: this.configService.get<string>('BUSINESS_TIMEZONE') ?? 'Asia/Jakarta',
            },
            {
                name: SEND_DAILY_RECAP_JOB,
                data: {},
            },
        );

        this.logger.log('BullMQ queues and workers initialized');
    }

    async onModuleDestroy() {
        await this.messageWorker?.close();
        await this.recapWorker?.close();
        await this.messageQueue?.close();
        await this.recapQueue?.close();
    }

    async enqueueRawMessageProcessing(rawMessageId: string) {
        if (!this.messageQueue) {
            this.logger.warn(`Queue unavailable, processing raw message ${rawMessageId} inline`);
            await this.processRawMessage(rawMessageId);
            return;
        }

        await this.messageQueue.add(
            PROCESS_RAW_MESSAGE_JOB,
            { rawMessageId },
            {
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 1000,
                },
            },
        );
    }

    private async processJob(job: Job) {
        if (job.name === PROCESS_RAW_MESSAGE_JOB) {
            await this.processRawMessage(job.data.rawMessageId as string);
            return;
        }

        if (job.name === SEND_DAILY_RECAP_JOB) {
            await this.recapService.sendDailyRecap(new Date());
        }
    }

    private async processRawMessage(rawMessageId: string) {
        const rawMessage = await this.prismaService.rawWhatsAppMessage.findUniqueOrThrow({
            where: {
                id: rawMessageId,
            },
        });

        const extraction = await this.aiProcessingService.extract(rawMessage);

        if (extraction.sales) {
            await this.reportsService.createFromExtraction({
                rawMessageId,
                sales: extraction.sales,
                confidenceScore: extraction.confidenceScore,
                requiresReview: extraction.requiresReview,
            });
        }

        if (extraction.issue) {
            await this.issuesService.createFromExtraction({
                rawMessageId,
                issue: extraction.issue,
                reportedBy: rawMessage.senderName ?? rawMessage.senderPhone,
                confidenceScore: extraction.confidenceScore,
                requiresReview: extraction.requiresReview,
            });
        }
    }
}
