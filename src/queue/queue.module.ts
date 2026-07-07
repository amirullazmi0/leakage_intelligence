import { Module } from '@nestjs/common';
import { AiProcessingModule } from '../ai-processing/ai-processing.module';
import { IssuesModule } from '../issues/issues.module';
import { RecapModule } from '../recap/recap.module';
import { ReportsModule } from '../reports/reports.module';
import { QueueService } from './queue.service';

@Module({
    imports: [AiProcessingModule, ReportsModule, IssuesModule, RecapModule],
    providers: [QueueService],
    exports: [QueueService],
})
export class QueueModule {}
