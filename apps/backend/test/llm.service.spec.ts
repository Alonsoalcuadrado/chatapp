import { Test } from '@nestjs/testing';
import { DomainPolicyService } from '../src/llm/domain-policy.service';
import { LocalAdvisorService } from '../src/llm/local-advisor.service';
import { LlmService } from '../src/llm/llm.service';
import { ToolService } from '../src/tools/tool.service';

describe('LlmService', () => {
  const originalApiKey = process.env.LLM_API_KEY;
  const originalModel = process.env.LLM_MODEL;

  afterEach(() => {
    process.env.LLM_API_KEY = originalApiKey;
    process.env.LLM_MODEL = originalModel;
    jest.restoreAllMocks();
  });

  it('passes history, executes the tool loop, and forwards streamed tokens', async () => {
    process.env.LLM_API_KEY = 'test-key';
    process.env.LLM_MODEL = 'gemini-test';

    const moduleRef = await Test.createTestingModule({
      providers: [ToolService, LocalAdvisorService, DomainPolicyService, LlmService]
    }).compile();

    const toolService = moduleRef.get(ToolService);
    const toolSpy = jest.spyOn(toolService, 'getRoomAssessmentGuidance');
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      functionCall: {
                        name: 'get_room_assessment_guidance',
                        args: { room: 'basement', concern: 'pre-purchase inspection' }
                      }
                    }
                  ]
                },
                finishReason: 'STOP'
              }
            ]
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              const encoder = new TextEncoder();
              controller.enqueue(
                encoder.encode(
                  'data: {"candidates":[{"content":{"parts":[{"text":"Check "}]}}]}\n\n'
                )
              );
              controller.enqueue(
                encoder.encode(
                  'data: {"candidates":[{"content":{"parts":[{"text":"drainage."}]},"finishReason":"STOP"}]}\n\n'
                )
              );
              controller.close();
            }
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream' }
          }
        )
      );

    const service = moduleRef.get(LlmService);
    const tokens: string[] = [];

    for await (const token of service.streamCompletion({
      history: [
        {
          turnIndex: 1,
          userMessage: {
            id: 'u1',
            role: 'user',
            content: 'What should I check in a roof inspection?',
            timestamp: '2026-01-01T10:00:00.000Z',
            turnIndex: 1
          },
          botMessage: {
            id: 'b1',
            role: 'assistant',
            content: 'Check flashing first.',
            timestamp: '2026-01-01T10:00:01.000Z',
            turnIndex: 1
          }
        }
      ],
      newMessage: 'What should I check in a basement before buying?'
    })) {
      tokens.push(token);
    }

    const firstRequest = fetchSpy.mock.calls[0]?.[1] as RequestInit;
    const firstBody = JSON.parse(String(firstRequest.body)) as {
      contents: Array<{ role: string; parts: Array<{ text?: string }> }>;
    };

    expect(firstBody.contents[0]?.parts[0]?.text).toBe(
      'What should I check in a roof inspection?'
    );
    expect(toolSpy).toHaveBeenCalledWith({
      room: 'basement',
      concern: 'pre-purchase inspection'
    });
    expect(tokens.join('')).toBe('Check drainage.');
  });
});
