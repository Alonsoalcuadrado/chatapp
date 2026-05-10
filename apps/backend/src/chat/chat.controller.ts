import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Res
} from '@nestjs/common';
import { Response } from 'express';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post('session')
  @HttpCode(HttpStatus.CREATED)
  createSession(): { sessionId: string } {
    return this.chat.createSession();
  }

  @Post(':sessionId/message')
  async sendMessage(
    @Param('sessionId') sessionId: string,
    @Body() body: SendMessageDto,
    @Res() response: Response
  ): Promise<void> {
    const replyStream = this.chat.createReplyStream(sessionId, body.message);
    let completedReply = '';

    response.status(HttpStatus.OK);
    response.setHeader('Content-Type', 'text/event-stream');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    response.flushHeaders();

    try {
      for await (const token of replyStream.tokens) {
        completedReply += token;
        response.write(this.sse({ token }));
      }

      replyStream.commit(completedReply);
      response.write(
        this.sse({
          done: true,
          turnIndex: replyStream.turnIndex
        })
      );
    } catch (error) {
      this.logStreamError(error);
      response.write(
        this.sse({
          error: 'LLM unavailable'
        })
      );
    } finally {
      response.end();
    }
  }

  @Get(':sessionId/history')
  @Header('Cache-Control', 'no-store')
  getHistory(@Param('sessionId') sessionId: string) {
    return this.chat.getHistory(sessionId);
  }

  @Delete(':sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteSession(@Param('sessionId') sessionId: string): void {
    this.chat.deleteSession(sessionId);
  }

  private sse(payload: Record<string, string | number | boolean>): string {
    return `data: ${JSON.stringify(payload)}\n\n`;
  }

  private logStreamError(error: unknown): void {
    const message = error instanceof Error ? error.message : 'Unknown stream error';
    console.error(`[ChatController] ${message}`);
  }
}
