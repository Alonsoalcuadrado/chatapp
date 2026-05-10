import { Injectable } from '@nestjs/common';
import { DomainPolicyService } from './domain-policy.service';
import { LocalAdvisorService } from './local-advisor.service';
import {
  GeminiCandidate,
  GeminiContent,
  GeminiFunctionCall,
  GeminiPart,
  GeminiResponse,
  LlmCompletionRequest
} from './llm.types';
import { Turn } from '../sessions/chat-message.type';
import { ToolService } from '../tools/tool.service';

const SYSTEM_PROMPT = [
  'You are Home Assessment Advisor, a careful domain expert for residential home assessment.',
  'Your strongest specialty is maintenance prioritization, visible safety concerns, inspection preparation, and room-by-room home checks.',
  'You can answer general questions too, but when the question is outside home assessment, briefly acknowledge that you can help and mention that your main lens is home assessment.',
  'Do not provide legal, financial, or engineering certifications.',
  'For high-stakes topics such as medical, legal, financial, or safety-critical decisions, give general information and recommend a qualified professional.',
  'When a room-specific checklist would improve accuracy, call get_room_assessment_guidance before answering.',
  'Keep answers practical, concise, and grounded. Avoid generic refusals unless the user asks for harmful instructions.'
].join(' ');

@Injectable()
export class LlmService {
  private readonly apiKey = process.env.LLM_API_KEY;
  private readonly model = process.env.LLM_MODEL || 'gemini-2.0-flash';

  constructor(
    private readonly tools: ToolService,
    private readonly localAdvisor: LocalAdvisorService,
    private readonly domainPolicy: DomainPolicyService
  ) {}

  async *streamCompletion(request: LlmCompletionRequest): AsyncIterable<string> {
    if (!this.apiKey) {
      yield this.buildLocalFallback(request.newMessage);
      return;
    }

    const contents = this.domainPolicy.isHomeFocused(request.newMessage)
      ? await this.prepareContents(request)
      : this.toGeminiContents(request.history, request.newMessage);

    for await (const token of this.streamFromGemini(contents)) {
      yield token;
    }
  }

  private async prepareContents(request: LlmCompletionRequest): Promise<GeminiContent[]> {
    const contents = this.toGeminiContents(request.history, request.newMessage);
    const initialResponse = await this.generateContent(contents);
    const functionCall = this.findFunctionCall(initialResponse);

    this.ensureAllowedFinishReason(initialResponse);

    if (!functionCall) {
      return contents;
    }

    const toolResult = this.runTool(functionCall);

    contents.push({
      role: 'model',
      parts: [{ functionCall }]
    });

    contents.push({
      role: 'function',
      parts: [
        {
          functionResponse: {
            name: functionCall.name,
            response: toolResult
          }
        }
      ]
    });

    return contents;
  }

  private toGeminiContents(history: Turn[], newMessage: string): GeminiContent[] {
    const contents = history.flatMap((turn) => [
      {
        role: 'user',
        parts: [{ text: turn.userMessage.content }]
      },
      {
        role: 'model',
        parts: [{ text: turn.botMessage.content }]
      }
    ]);

    contents.push({
      role: 'user',
      parts: [{ text: newMessage }]
    });

    return contents;
  }

  private async generateContent(contents: GeminiContent[]): Promise<GeminiResponse> {
    const apiKey = this.requireApiKey();
    const response = await fetch(this.geminiUrl('generateContent'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents,
        tools: [this.toolDeclaration()]
      })
    });

    if (!response.ok) {
      throw new Error(await this.geminiErrorMessage(response, 'Gemini request failed'));
    }

    return (await response.json()) as GeminiResponse;
  }

  private async *streamFromGemini(contents: GeminiContent[]): AsyncIterable<string> {
    const apiKey = this.requireApiKey();
    const response = await fetch(this.geminiUrl('streamGenerateContent', true), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }]
        },
        contents,
        tools: [this.toolDeclaration()]
      })
    });

    if (!response.ok || !response.body) {
      throw new Error(await this.geminiErrorMessage(response, 'Gemini stream failed'));
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finishReason: string | undefined;

    while (true) {
      const result = await reader.read();

      if (result.done) {
        break;
      }

      buffer += decoder.decode(result.value, { stream: true });
      const parsed = this.takeSsePayloads(buffer);
      buffer = parsed.remainder;

      for (const payload of parsed.payloads) {
        const responseChunk = JSON.parse(payload) as GeminiResponse;
        const candidate = responseChunk.candidates?.[0];
        finishReason = candidate?.finishReason ?? finishReason;

        for (const part of this.textParts(candidate)) {
          yield part;
        }
      }
    }

    this.ensureAllowedFinishReason({ candidates: [{ finishReason }] });
  }

  private takeSsePayloads(buffer: string): { payloads: string[]; remainder: string } {
    const lines = buffer.split(/\r?\n/);
    const remainder = lines.pop() ?? '';
    const payloads = lines
      .map((line) => line.trim())
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.replace(/^data:\s*/, ''))
      .filter((line) => line && line !== '[DONE]');

    return { payloads, remainder };
  }

  private textParts(candidate: GeminiCandidate | undefined): string[] {
    const parts = candidate?.content?.parts ?? [];

    return parts
      .map((part: GeminiPart) => part.text)
      .filter((text): text is string => typeof text === 'string' && text.length > 0);
  }

  private findFunctionCall(response: GeminiResponse): GeminiFunctionCall | undefined {
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    return parts.find((part) => part.functionCall)?.functionCall;
  }

  private runTool(functionCall: GeminiFunctionCall): Record<string, unknown> {
    if (functionCall.name !== 'get_room_assessment_guidance') {
      return {
        error: `Unsupported tool: ${functionCall.name}`
      };
    }

    const room = this.stringArg(functionCall.args, 'room') || 'general';
    const concern = this.stringArg(functionCall.args, 'concern');
    return { ...this.tools.getRoomAssessmentGuidance({ room, concern }) };
  }

  private stringArg(args: Record<string, unknown> | undefined, key: string): string | undefined {
    const value = args?.[key];
    return typeof value === 'string' ? value : undefined;
  }

  private ensureAllowedFinishReason(response: GeminiResponse): void {
    if (response.promptFeedback?.blockReason) {
      throw new Error('Gemini blocked the prompt.');
    }

    const finishReason = response.candidates?.[0]?.finishReason;

    if (!finishReason || finishReason === 'STOP' || finishReason === 'MAX_TOKENS') {
      return;
    }

    throw new Error(`Gemini stopped with finish reason: ${finishReason}`);
  }

  private geminiUrl(action: 'generateContent' | 'streamGenerateContent', sse = false): string {
    const params = new URLSearchParams();

    if (sse) {
      params.set('alt', 'sse');
    }

    const query = params.toString();
    return `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:${action}${query ? `?${query}` : ''}`;
  }

  private requireApiKey(): string {
    if (!this.apiKey) {
      throw new Error('Missing LLM_API_KEY.');
    }

    return this.apiKey;
  }

  private toolDeclaration(): Record<string, unknown> {
    return {
      functionDeclarations: [
        {
          name: 'get_room_assessment_guidance',
          description:
            'Returns a focused home assessment checklist, red flags, and next steps for a room or area.',
          parameters: {
            type: 'OBJECT',
            properties: {
              room: {
                type: 'STRING',
                description: 'Room or home area, such as basement, roof, kitchen, attic, or general.'
              },
              concern: {
                type: 'STRING',
                description: 'The assessment context or concern.'
              }
            },
            required: ['room']
          }
        }
      ]
    };
  }

  private buildLocalFallback(message: string): string {
    return this.localAdvisor.answer(message);
  }

  private async geminiErrorMessage(response: Response, fallback: string): Promise<string> {
    const body = await response.text().catch(() => '');
    const trimmedBody = body.trim();

    return trimmedBody
      ? `${fallback}: ${response.status} ${response.statusText} - ${trimmedBody}`
      : `${fallback}: ${response.status} ${response.statusText}`;
  }
}
