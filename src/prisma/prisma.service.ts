import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../../generated/prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(PrismaService.name);

    constructor(configService: ConfigService) {
        const databaseUrl = configService.get<string>('DATABASE_URL');

        if (!databaseUrl) {
            throw new Error('DATABASE_URL is not configured');
        }

        super({
            adapter: new PrismaPg({ connectionString: databaseUrl }),
            log: [
                { emit: 'event', level: 'query' },
                { emit: 'event', level: 'info' },
                { emit: 'event', level: 'warn' },
                { emit: 'event', level: 'error' },
            ],
        });

        const prisma = this as PrismaClient<Prisma.LogLevel>;

        prisma.$on('query', (event: Prisma.QueryEvent) => {
            this.logger.debug(`Query ${event.duration}ms: ${event.query}`);
        });

        prisma.$on('info', (event: Prisma.LogEvent) => {
            this.logger.log(event.message);
        });

        prisma.$on('warn', (event: Prisma.LogEvent) => {
            this.logger.warn(event.message);
        });

        prisma.$on('error', (event: Prisma.LogEvent) => {
            this.logger.error(event.message);
        });
    }

    async onModuleInit() {
        await this.$connect();
        this.logger.log('Connected to database');
    }

    async onModuleDestroy() {
        await this.$disconnect();
        this.logger.log('Disconnected from database');
    }
}
