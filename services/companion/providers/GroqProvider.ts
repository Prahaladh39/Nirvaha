/**
 * Groq AI Provider
 *
 * Routes chat completion requests through Nirvaha's authenticated backend proxy
 * (`/api/ai/companion`) when the user is signed in, falling back to a direct key
 * only in local development when explicitly provided.
 */

import { auth } from '../../../config/firebase';
import { authenticatedRequest } from '../../apiClient';
import { ChatMessage, ModelConfig } from '../types';
import { IAIProvider } from './AIProvider';

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

const DEFAULT_CONFIG: Required<ModelConfig> = {
  temperature: 0.72,
  topP: 0.95,
  maxTokens: 600,
  model: DEFAULT_MODEL,
};

export class GroqProvider implements IAIProvider {
  private getDevFallbackKey(): string | undefined {
    return typeof __DEV__ !== 'undefined' && __DEV__
      ? process.env.EXPO_PUBLIC_GROQ_API_KEY
      : undefined;
  }

  getName(): string {
    return 'Groq';
  }

  isAvailable(): boolean {
    return Boolean(auth.currentUser || this.getDevFallbackKey());
  }

  async generateResponse(
    messages: ChatMessage[],
    config?: ModelConfig
  ): Promise<string> {
    const mergedConfig = { ...DEFAULT_CONFIG, ...config };

    // 1. Preferred secure path: server-side authenticated proxy (no client secret exposed)
    if (auth.currentUser) {
      try {
        const proxyRes = await authenticatedRequest<{
          success: boolean;
          data?: { reply?: string };
        }>('/api/ai/companion', {
          method: 'POST',
          body: JSON.stringify({
            messages,
            model: mergedConfig.model,
            temperature: mergedConfig.temperature,
            topP: mergedConfig.topP,
            maxTokens: mergedConfig.maxTokens,
          }),
        });
        const reply = proxyRes?.data?.reply?.trim();
        if (reply) {
          return reply;
        }
      } catch (proxyErr) {
        if (!this.getDevFallbackKey()) {
          throw proxyErr;
        }
      }
    }

    // 2. Development-only direct fallback when backend proxy isn't deployed yet
    const apiKey = this.getDevFallbackKey();
    if (!apiKey) {
      throw new Error('AI Companion service is unavailable or requires authentication.');
    }

    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: mergedConfig.model,
        messages,
        temperature: mergedConfig.temperature,
        top_p: mergedConfig.topP,
        max_tokens: mergedConfig.maxTokens,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
      choices?: Array<{ message?: { content?: string } }>;
    };
    if (!response.ok) {
      throw new Error(data.error?.message || 'AI request failed');
    }

    const replyText = data.choices?.[0]?.message?.content?.trim();
    if (!replyText) {
      throw new Error('Empty response from AI provider');
    }

    return replyText;
  }
}
