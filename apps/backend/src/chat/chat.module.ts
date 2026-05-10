import { Module } from '@nestjs/common';
import { LlmModule } from '../llm/llm.module';
import { SessionModule } from '../sessions/session.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  imports: [SessionModule, LlmModule],
  controllers: [ChatController],
  providers: [ChatService]
})
export class ChatModule {}
