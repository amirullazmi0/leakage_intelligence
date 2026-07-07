import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { QueueModule } from './queue/queue.module';
import { PrismaModule } from './prisma/prisma.module';
import { WhatsAppModule } from './whatsapp/whatsapp.module';

@Module({
    imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, QueueModule, WhatsAppModule],
    controllers: [AppController],
    providers: [AppService],
})
export class AppModule {}
