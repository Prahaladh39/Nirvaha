import * as ImageManipulator from 'expo-image-manipulator';
import { Asset } from 'expo-asset';

const PIAPI_KEY =
  typeof __DEV__ !== 'undefined' && __DEV__ ? process.env.EXPO_PUBLIC_PIAPI_KEY || '' : '';
const MAX_POLL_ATTEMPTS = 30; // Max 60 seconds total polling guard
const POLL_INTERVAL_MS = 2000;

export async function getCompressedBase64Image(uri: string | number): Promise<string> {
  let localUri = typeof uri === 'string' ? uri : '';

  if (typeof uri === 'number' || (typeof uri === 'string' && uri.startsWith('http'))) {
    const asset = await Asset.fromModule(uri).downloadAsync();
    localUri = asset.localUri || asset.uri;
  }

  const manipResult = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: 1024 } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
  );

  return `data:image/jpeg;base64,${manipResult.base64}`;
}

/**
 * Triggers the face-swap API on PiAPI with bounded polling timeout.
 * Note: For production rollout, proxy PiAPI via backend and keep PIAPI_KEY off mobile bundles.
 */
export async function generateWisdomSelfie(
  targetImageUri: string | number,
  swapImageUri: string | number
): Promise<string> {
  if (!PIAPI_KEY) {
    throw new Error('Wisdom Selfie generation is currently unavailable.');
  }

  const targetBase64 = await getCompressedBase64Image(targetImageUri);
  const swapBase64 = await getCompressedBase64Image(swapImageUri);

  const response = await fetch('https://api.piapi.ai/api/face_swap/v1/async', {
    method: 'POST',
    headers: {
      'X-API-Key': PIAPI_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      target_image: targetBase64,
      swap_image: swapBase64,
      result_type: 'url',
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to start image generation (HTTP ${response.status}).`);
  }

  const prediction = await response.json();
  if (prediction.code !== 200 || !prediction.data?.task_id) {
    throw new Error(prediction.message || 'Image generation request rejected.');
  }

  const predictionId = prediction.data.task_id;

  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));

    const statusResponse = await fetch('https://api.piapi.ai/api/face_swap/v1/fetch', {
      method: 'POST',
      headers: {
        'X-API-Key': PIAPI_KEY,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ task_id: predictionId }),
    });

    if (!statusResponse.ok) {
      throw new Error(`Failed to check generation status (HTTP ${statusResponse.status}).`);
    }

    const statusData = await statusResponse.json();
    if (statusData.code !== 200) {
      throw new Error(statusData.message || 'Image generation polling failed.');
    }

    const status = statusData.data?.status;
    if (status === 'success' || status === 'completed') {
      return (
        statusData.data.image ||
        statusData.data.image_url ||
        statusData.data.url ||
        statusData.data.result
      );
    }
    if (status === 'failed' || status === 'canceled') {
      throw new Error('Image generation could not be completed.');
    }
  }

  throw new Error('Image generation timed out. Please try again.');
}
