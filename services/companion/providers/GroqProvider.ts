/**
 * Groq AI Provider (Secure Backend Proxy Only)
 *
 * All LLM requests route through Nirvaha's authenticated backend (`/api/ai/companion`).
 * No Groq API key is ever bundled or used inside the React Native client.
 */

import { auth } from '../../../config/firebase';
import { authenticatedRequest } from '../../apiClient';
import { ChatMessage, ModelConfig } from '../types';
import { IAIProvider } from './AIProvider';

const COMPANION_ENDPOINT = '/api/ai/companion';
// Active Groq production model accessible on standard & production plans
// (llama-3.3-70b-versatile moved to Enterprise tier and returns HTTP 404).
const DEFAULT_MODEL = 'openai/gpt-oss-120b';

const DEFAULT_CONFIG: Required<ModelConfig> = {
  temperature: 0.65,
  topP: 0.9,
  maxTokens: 480,
  model: DEFAULT_MODEL,
};

export interface GroqSuggestedDestination {
  id: string;
  label: string;
  pathname: string;
  description: string;
}

export interface GroqDetailedResponse {
  reply: string;
  suggestions: GroqSuggestedDestination[];
}

export class GroqProvider implements IAIProvider {
  getName(): string {
    return 'Groq';
  }

  isAvailable(): boolean {
    return Boolean(auth.currentUser);
  }

  async generateDetailedResponse(
    messages: ChatMessage[],
    config?: ModelConfig
  ): Promise<GroqDetailedResponse> {
    if (!auth.currentUser) {
      const err = new Error('Please sign in to use Nirvaha Chat.');
      err.name = 'UnauthenticatedError';
      throw err;
    }

    const mergedConfig = { ...DEFAULT_CONFIG, ...config };
    const sanitized = messages.filter(
      (m) =>
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    );

    if (sanitized.length === 0) {
      throw new Error('Cannot send an empty message to Nirvaha Chat.');
    }

    const startMs = Date.now();
    console.info('[NirvahaChat] request start', {
      endpoint: COMPANION_ENDPOINT,
      method: 'POST',
      model: mergedConfig.model,
      turnCount: sanitized.length,
    });

    try {
      const proxyRes = await authenticatedRequest<{
        success: boolean;
        data?: {
          reply?: string;
          suggestions?: GroqSuggestedDestination[];
        };
      }>(COMPANION_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({
          messages: sanitized,
          model: mergedConfig.model,
          temperature: mergedConfig.temperature,
          topP: mergedConfig.topP,
          maxTokens: mergedConfig.maxTokens,
        }),
      });

      const reply = typeof proxyRes?.data?.reply === 'string' ? proxyRes.data.reply.trim() : '';
      if (!reply) {
        console.error('[NirvahaChat] empty reply parsed', {
          endpoint: COMPANION_ENDPOINT,
          method: 'POST',
          hasData: Boolean(proxyRes?.data),
          durationMs: Date.now() - startMs,
        });
        const emptyErr = new Error('Empty response from Nirvaha Chat service.');
        emptyErr.name = 'EmptyResponseError';
        throw emptyErr;
      }

      console.info('[NirvahaChat] response parsed', {
        endpoint: COMPANION_ENDPOINT,
        method: 'POST',
        status: 200,
        replyLength: reply.length,
        suggestionCount: Array.isArray(proxyRes?.data?.suggestions)
          ? proxyRes.data.suggestions.length
          : 0,
        durationMs: Date.now() - startMs,
      });

      return {
        reply,
        suggestions: Array.isArray(proxyRes?.data?.suggestions)
          ? proxyRes.data.suggestions
          : [],
      };
    } catch (err: any) {
      // Structured safe error logging — never prints keys, tokens, or message text
      console.error('[NirvahaChat] request failed', {
        endpoint: COMPANION_ENDPOINT,
        method: 'POST',
        errorName: err?.name || 'Error',
        status: typeof err?.status === 'number' ? err.status : undefined,
        code: typeof err?.code === 'string' ? err.code : undefined,
        errorMessage: String(err?.message || 'Unknown error').slice(0, 200),
        durationMs: Date.now() - startMs,
      });
      throw err;
    }
  }

  async generateResponse(
    messages: ChatMessage[],
    config?: ModelConfig
  ): Promise<string> {
    const res = await this.generateDetailedResponse(messages, config);
    return res.reply;
  }
}
