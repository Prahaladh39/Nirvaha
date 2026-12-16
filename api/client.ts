import { auth } from '../config/firebase';
import { authenticatedRequest } from '../services/apiClient';

/**
 * API Client
 *
 * Utility functions for API interactions.
 * Routes AI checks through Nirvaha's authenticated backend proxy when signed in,
 * avoiding exposing provider secret keys in production mobile bundles.
 */
export async function detectBeard(base64Image: string): Promise<boolean> {
  if (auth.currentUser) {
    try {
      const res = await authenticatedRequest<{ success: boolean; data?: { hasBeard?: boolean } }>(
        '/api/ai/beard-check',
        {
          method: 'POST',
          body: JSON.stringify({ base64Image }),
        }
      );
      if (typeof res?.data?.hasBeard === 'boolean') {
        return res.data.hasBeard;
      }
    } catch (proxyErr) {
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn('[BeardCheck] Server proxy unavailable in dev:', proxyErr);
      }
    }
  }

  const devApiKey =
    typeof __DEV__ !== 'undefined' && __DEV__ ? process.env.EXPO_PUBLIC_GROQ_API_KEY : undefined;
  if (!devApiKey) return true;

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${devApiKey}`,
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: "Does the person in this image have a beard or noticeable facial hair? Answer strictly with a single word: 'yes' or 'no'.",
              },
              { type: 'image_url', image_url: { url: base64Image } },
            ],
          },
        ],
        temperature: 0.1,
        max_tokens: 10,
      }),
    });

    const data = await response.json();
    if (data.error) {
      return true;
    }

    const reply = data.choices?.[0]?.message?.content?.trim().toLowerCase() || '';
    return reply.includes('yes');
  } catch {
    return true;
  }
}
