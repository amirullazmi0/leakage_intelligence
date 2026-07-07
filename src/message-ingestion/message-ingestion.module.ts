import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module';
import { MessageIngestionService } from './message-ingestion.service';

@Module({
    imports: [QueueModule],
    providers: [MessageIngestionService],
    exports: [MessageIngestionService],
})
export class MessageIngestionModule {}
