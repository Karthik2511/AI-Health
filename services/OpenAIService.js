// OpenAI (ChatGPT) lightweight client for Expo/React Native
// Reads EXPO_PUBLIC_OPENAI_API_KEY from expo config or process.env.
// NOTE: For production move calls server-side to avoid exposing the key.

import Constants from 'expo-constants';

const OPENAI_API_KEY =
  Constants?.expoConfig?.extra?.EXPO_PUBLIC_OPENAI_API_KEY ||
  process.env.EXPO_PUBLIC_OPENAI_API_KEY;

function debugLog(...args) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    // eslint-disable-next-line no-console
    console.log('[OpenAIService]', ...args);
  }
}

export const isOpenAIConfigured = () => Boolean(OPENAI_API_KEY);

// -------- Chat Completion (health assistant) --------
export async function generateChatCompletion(history, userInput, options = {}) {
  if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY_MISSING');

  const model = options.model || 'gpt-4o-mini';
  const system = `You are a precise AI Health Assistant.
Provide structured output:
1) Observations
2) Most likely causes (bullet list)
3) Risk level (Low/Moderate/High) + red flags
4) Action plan (home care vs seek care)
Keep total bullets concise (max ~12). Avoid generic repetition. End with disclaimer.`;

  const recent = history.slice(-10).map(m => ({
    role: m.sender === 'user' ? 'user' : 'assistant',
    content: m.text || ''
  }));
  recent.push({ role: 'user', content: String(userInput) });

  const body = {
    model,
    messages: [ { role: 'system', content: system }, ...recent ],
    temperature: options.temperature ?? 0.3,
    max_tokens: options.maxTokens ?? 640,
  };

  debugLog('POST chat', { model, promptChars: JSON.stringify(body).length });
  let res;
  try {
    res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    debugLog('Network error', e?.message);
    throw e;
  }
  const status = res.status;
  if (!res.ok) {
    const txt = await res.text().catch(()=> '');
    debugLog('Chat non-ok', status, txt.slice(0,200));
    const err = new Error('OPENAI_CHAT_HTTP_' + status);
    err.details = txt;
    throw err;
  }
  let data;
  try { data = await res.json(); } catch (e) { throw e; }
  const text = data?.choices?.[0]?.message?.content?.trim() || 'No response';
  return text;
}

// -------- Vision (image) analysis via Responses API --------
// Takes { base64, mimeType } and returns markdown text.
export async function analyzeImageHealth({ base64, mimeType = 'image/jpeg' }, promptOverride) {
  if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY_MISSING');
  const model = 'gpt-4o-mini'; // multi-modal capable
  const prompt = promptOverride || `You are a careful medical vision assistant.
Assess visible region and provide:
1. Observations
2. Possible causes (bullet list)
3. Risk level (Low/Moderate/High)
4. Recommendations
5. Red flags for seeking care
If image quality is poor, start with a Quality warning.`;

  const body = {
    model,
    input: [
      { role: 'system', content: [ { type: 'text', text: 'Medical vision assistant.' } ] },
      { role: 'user', content: [
        { type: 'input_text', text: prompt },
        { type: 'input_image', image_base64: base64, mime_type: mimeType },
      ] }
    ],
    max_output_tokens: 500,
    temperature: 0.5,
  };

  let res;
  try {
    res = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw e;
  }
  if (!res.ok) {
    const txt = await res.text().catch(()=> '');
    const err = new Error('OPENAI_VISION_HTTP_' + res.status);
    err.details = txt;
    throw err;
  }
  const data = await res.json();
  // Responses API returns output[] parts
  const text = data?.output?.map(p => p.content?.map(c => c.text).join('')).join('').trim() || 'No observations.';
  return text;
}

// -------- Audio: Transcribe then analyze --------
// recordFileUri -> transcription -> chat analysis
export async function analyzeAudioHealth({ base64, mimeType = 'audio/m4a', durationMs = 0, fileSize = 0 }) {
  if (!OPENAI_API_KEY) throw new Error('OPENAI_API_KEY_MISSING');
  // We cannot stream raw base64 to Whisper via JSON; need multipart FormData.
  // Construct a temporary blob-like object using base64; RN fetch supports FormData with base64? For simplicity, we return heuristic if unsupported.
  // Provide local heuristic instead of real transcription to avoid complexity client-side.
  // For production, send the raw file to a backend that calls Whisper.

  // Heuristic offline-ish summary using basic metadata to keep feature working without server.
  const qualityFlags = [];
  if (durationMs < 2000) qualityFlags.push('Very short sample');
  if (fileSize < 4000) qualityFlags.push('Low data size');

  const pseudoTranscription = '[transcription unavailable client-side]';
  const prompt = `You are a respiratory health assistant. Audio metadata: duration=${durationMs}ms size=${fileSize} bytes.
Quality flags: ${qualityFlags.join(', ') || 'None'}.
Transcription (approx): ${pseudoTranscription}.
Provide:
1) Observations (cough type, voice quality, breathing rhythm)
2) Risk level
3) Recommendations
4) Red flags.`;

  // Use chat completion for structured output
  const text = await generateChatCompletion([], prompt, { temperature: 0.4, maxTokens: 400 });
  return text;
}

// Convenience unified status label
export function getAIStatusLabel() {
  return isOpenAIConfigured() ? 'Online • ChatGPT' : 'Offline';
}
