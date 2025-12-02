// Gemini Vision: analyze an image (base64 or URL) with safety fallbacks
import Constants from 'expo-constants';
import { getVisionModel } from './GeminiModels';

const API_KEY =
  Constants?.expoConfig?.extra?.EXPO_PUBLIC_GEMINI_API_KEY ||
  process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// Model is resolved dynamically from the account's available models

function debugLog(...args) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    // eslint-disable-next-line no-console
    console.log('[GeminiVisionService]', ...args);
  }
}

export const isGeminiVisionConfigured = () => Boolean(API_KEY);

// input: { inlineData: { data: base64, mimeType } } or { fileUri }
export async function analyzeImageWithGemini({ base64, mimeType = 'image/jpeg' }, promptText = 'Analyze this medical image and provide potential observations, risk level, and recommendations. Respond in bullet points.') {
  if (!API_KEY) throw new Error('GEMINI_API_KEY_MISSING');

  const base = 'https://generativelanguage.googleapis.com/v1beta/models';

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: promptText },
          {
            inlineData: {
              data: base64,
              mimeType,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: 512,
    },
  };

  let res;
  let lastTxt = '';
  let lastStatus = 0;
  const model = await getVisionModel();
  if (!model) {
    const err = new Error('GEMINI_NO_VISION_MODEL_AVAILABLE');
    throw err;
  }
  {
    const url = `${base}/${model}:generateContent?key=${API_KEY}`;
    debugLog('POST vision', { model, mimeType, base64Length: base64?.length, promptLength: promptText.length });
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (networkErr) {
      debugLog('Network error vision', networkErr);
      throw networkErr;
    }
    lastStatus = res.status;
    if (!res.ok) {
      lastTxt = await res.text().catch(() => '');
      debugLog('Non-OK vision response', lastStatus, lastTxt.slice(0, 200));
    }
  }
  if (!res || !res.ok) {
    const err = new Error(`GEMINI_VISION_HTTP_${lastStatus}`);
    err.details = lastTxt;
    throw err;
  }
  let data;
  try {
    data = await res.json();
  } catch (parseErr) {
    debugLog('Vision JSON parse error', parseErr);
    throw parseErr;
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || 'No observations available.';
  return text;
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch (_) {
    return null;
  }
}

// Classify the image to reduce mislabeling (e.g., hand vs eye)
// Returns: { region: 'eye'|'face'|'hand'|'arm'|'leg'|'torso'|'wound'|'unknown', primaryCategory: 'Skin Conditions'|'Eye Conditions'|'Wound Assessment'|'General Symptoms', confidence: number, notes?: string, qualityWarnings?: string[] }
export async function detectImageContext({ base64, mimeType = 'image/jpeg' }) {
  if (!API_KEY) throw new Error('GEMINI_API_KEY_MISSING');

  const base = 'https://generativelanguage.googleapis.com/v1beta/models';
  const schema = {
    region: "eye|face|hand|arm|leg|torso|wound|unknown",
    primaryCategory: "Skin Conditions|Eye Conditions|Wound Assessment|General Symptoms",
    confidence: "0-100",
    notes: "string",
    qualityWarnings: ["string"],
  };
  const prompt = `Identify the body region and best medical category for this photo. Respond ONLY with JSON matching this schema:
{
  "region": "${schema.region}",
  "primaryCategory": "${schema.primaryCategory}",
  "confidence": number,
  "notes": string,
  "qualityWarnings": string[]
}
No extra text.`;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          { inlineData: { data: base64, mimeType } },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, maxOutputTokens: 200 },
  };

  let res;
  let lastTxt = '';
  let lastStatus = 0;
  const model = await getVisionModel();
  if (!model) {
    const err = new Error('GEMINI_NO_VISION_MODEL_AVAILABLE');
    throw err;
  }
  {
    const url = `${base}/${model}:generateContent?key=${API_KEY}`;
    debugLog('POST detect', { model, mimeType, base64Length: base64?.length });
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (networkErr) {
      debugLog('Network error detect', networkErr);
      throw networkErr;
    }
    lastStatus = res.status;
    if (!res.ok) {
      lastTxt = await res.text().catch(() => '');
      debugLog('Non-OK detect response', lastStatus, lastTxt.slice(0, 200));
    }
  }
  if (!res || !res.ok) {
    const err = new Error(`GEMINI_VISION_HTTP_${lastStatus}`);
    err.details = lastTxt;
    throw err;
  }
  let data;
  try {
    data = await res.json();
  } catch (parseErr) {
    debugLog('Detect JSON parse error', parseErr);
    throw parseErr;
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  const parsed = safeJsonParse(text?.trim());
  return (
    parsed || {
      region: 'unknown',
      primaryCategory: 'General Symptoms',
      confidence: 50,
      notes: 'Could not parse response',
      qualityWarnings: [],
    }
  );
}
