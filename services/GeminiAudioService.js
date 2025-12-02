// Gemini Audio: analyze a short recorded audio clip of cough/voice
import Constants from 'expo-constants';
import { getAudioModel } from './GeminiModels';

const API_KEY =
  Constants?.expoConfig?.extra?.EXPO_PUBLIC_GEMINI_API_KEY ||
  process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// Model is resolved dynamically for the account

function debugLog(...args) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log('[GeminiAudioService]', ...args);
  }
}

export const isGeminiAudioConfigured = () => Boolean(API_KEY);

// input: { base64, mimeType, features?: { durationMs, fileSize, notes? } }
export async function analyzeAudioWithGemini({ base64, mimeType = 'audio/m4a', features = {} }, promptText) {
  if (!API_KEY) throw new Error('GEMINI_API_KEY_MISSING');

  const base = `https://generativelanguage.googleapis.com/v1beta/models`;

  const defaultPrompt = `You are an AI assistant analyzing a short audio sample for respiratory health.
Use both the audio content and these metadata features: duration=${features.durationMs||'unknown'}ms, size=${features.fileSize||'unknown'} bytes.
Classify: cough type (dry/wet), possible hoarseness, breathing rhythm/irregularities.
Respond with:
1) Observations
2) Risk level (Low/Moderate/High)
3) Recommendations (3–5 bullets)
4) When to seek care (red flags)
If quality is poor (very short < 2s, background noise), mention "Quality warning" first.`;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: promptText || defaultPrompt },
          { inlineData: { data: base64, mimeType } },
        ],
      },
    ],
    generationConfig: { temperature: 0.6, maxOutputTokens: 400 },
  };

  debugLog('POST audio', { mimeType, base64Length: base64?.length, features });
  let res;
  let lastTxt = '';
  let lastStatus = 0;
  const model = await getAudioModel();
  if (!model) {
    const err = new Error('GEMINI_NO_AUDIO_MODEL_AVAILABLE');
    throw err;
  }
  {
    const url = `${base}/${model}:generateContent?key=${API_KEY}`;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (networkErr) {
      debugLog('Network error audio', networkErr);
      throw networkErr;
    }
    lastStatus = res.status;
    if (!res.ok) {
      lastTxt = await res.text().catch(() => '');
      debugLog('Non-OK audio response', lastStatus, lastTxt.slice(0, 200));
    }
  }
  if (!res || !res.ok) {
    const err = new Error(`GEMINI_AUDIO_HTTP_${lastStatus}`);
    err.details = lastTxt;
    throw err;
  }
  let data;
  try {
    data = await res.json();
  } catch (parseErr) {
    throw parseErr;
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || 'No observations available.';
  return text;
}
