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

const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

const DEFAULT_CONFIG: Required<ModelConfig> = {
  temperature: 0.65,
  topP: 0.9,
  maxTokens: 420,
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
      throw new Error('Please sign in to use Nirvaha Chat.');
    }

    const mergedConfig = { ...DEFAULT_CONFIG, ...config };
    const sanitized = messages.filter((m) => m.role === 'user' || m.role === 'assistant');

    const proxyRes = await authenticatedRequest<{
      success: boolean;
      data?: {
        reply?: string;
        suggestions?: GroqSuggestedDestination[];
      };
    }>('/api/ai/companion', {
      method: 'POST',
      body: JSON.stringify({
        messages: sanitized,
        model: mergedConfig.model,
        temperature: mergedConfig.temperature,
        topP: mergedConfig.topP,
        maxTokens: mergedConfig.maxTokens,
      }),
    });

    const reply = proxyRes?.data?.reply?.trim();
    if (!reply) {
      throw new Error('Empty response from Nirvaha Chat service.');
    }

    return {
      reply,
      suggestions: Array.isArray(proxyRes?.data?.suggestions) ? proxyRes.data.suggestions : [],
    };
  }

  async generateResponse(
    messages: ChatMessage[],
    config?: ModelConfig
  ): Promise<string> {
    const res = await this.generateDetailedResponse(messages, config);
    return res.reply;
  }
}
