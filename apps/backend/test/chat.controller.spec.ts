import { GoneException, HttpStatus, NotFoundException } from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { Response } from 'express';
import { ChatController } from '../src/chat/chat.controller';
import { ChatService } from '../src/chat/chat.service';
import { ClockService } from '../src/common/clock/clock.service';
import { LlmService } from '../src/llm/llm.service';
import { SessionService } from '../src/sessions/session.service';

describe('ChatController', () => {
  let controller: ChatController;
  let now: number;

  beforeEach(async () => {
    now = new Date('2026-01-01T10:00:00.000Z').getTime();

    const moduleRef = await Test.createTestingModule({
      controllers: [ChatController],
      providers: [
        ChatService,
        SessionService,
        {
          provide: ClockService,
          useValue: {
            now: () => now,
            isoNow: () => new Date(now).toISOString()
          } satisfies ClockService
        },
        {
          provide: LlmService,
          useValue: {
            streamCompletion: async function* () {
              yield 'Inspect drainage.';
            }
          } satisfies Pick<LlmService, 'streamCompletion'>
        }
      ]
    }).compile();

    controller = moduleRef.get(ChatController);
  });

  it('returns 201 metadata for session creation', () => {
    const status = Reflect.getMetadata(HTTP_CODE_METADATA, controller.createSession);
    const response = controller.createSession();

    expect(status).toBe(HttpStatus.CREATED);
    expect(response.sessionId).toBeDefined();
  });

  it('returns 404 for an unknown session', async () => {
    await expect(
      controller.sendMessage('unknown', { message: 'Inspect the roof.' }, createMockResponse())
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns 410 for an idle-expired session', async () => {
    const { sessionId } = controller.createSession();

    now += 30 * 60 * 1000 + 1;

    await expect(
      controller.sendMessage(sessionId, { message: 'Inspect the basement.' }, createMockResponse())
    ).rejects.toBeInstanceOf(GoneException);
  });

  it('streams replies with the SSE content type', async () => {
    const { sessionId } = controller.createSession();
    const mockResponse = createMockResponse();

    await controller.sendMessage(sessionId, { message: 'Inspect the basement.' }, mockResponse);

    expect(mockResponse.setHeader).toHaveBeenCalledWith('Content-Type', 'text/event-stream');
    expect(mockResponse.write).toHaveBeenCalledWith('data: {"token":"Inspect drainage."}\n\n');
    expect(mockResponse.write).toHaveBeenCalledWith('data: {"done":true,"turnIndex":1}\n\n');
    expect(mockResponse.end).toHaveBeenCalled();
  });

  it('emits an SSE error when the LLM stream fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);

    const failingController = new ChatController({
      createSession: () => ({ sessionId: 'session-id' }),
      getHistory: jest.fn(),
      deleteSession: jest.fn(),
      createReplyStream: () => ({
        turnIndex: 1,
        tokens: async function* () {
          throw new Error('Provider unavailable.');
        },
        commit: jest.fn()
      })
    } as unknown as ChatService);
    const mockResponse = createMockResponse();

    await failingController.sendMessage(
      'session-id',
      { message: 'Inspect the roof.' },
      mockResponse
    );

    expect(mockResponse.write).toHaveBeenCalledWith('data: {"error":"LLM unavailable"}\n\n');
    expect(mockResponse.end).toHaveBeenCalled();
  });
});

function createMockResponse(): Response {
  const response = {
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
    flushHeaders: jest.fn(),
    write: jest.fn(),
    end: jest.fn()
  };

  return response as unknown as Response;
}
