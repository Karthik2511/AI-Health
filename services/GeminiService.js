// Lightweight Gemini API client for Expo/React Native
// Uses EXPO_PUBLIC_GEMINI_API_KEY from your .env for client-side calls.
// Note: Exposing API keys in a client app is not secure for production —
// use a simple backend proxy for production apps.

import Constants from 'expo-constants';
import { getChatModel } from './GeminiModels';

const API_KEY =
  Constants?.expoConfig?.extra?.EXPO_PUBLIC_GEMINI_API_KEY ||
  process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// Resolved dynamically via getChatModel()

function debugLog(...args) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    // eslint-disable-next-line no-console
    console.log('[GeminiService]', ...args);
  }
}

export const isGeminiConfigured = () => Boolean(API_KEY);

// Convert our local message format to Gemini "contents"
function buildContents(history = [], userInput) {
  const contents = [];
  const take = 10; // keep prompt small
  const recent = history.slice(-take);

  // System-style instruction to keep responses health-focused, safe, and helpful
  const systemPreamble = `You are a careful, helpful AI Health Assistant.
Respond concisely with the following sections:
1) Observations
2) Risk level (Low/Moderate/High)
3) Recommendations (3–5 bullets)
4) When to seek care (red flags)
End with: "This is general guidance and not a diagnosis. Consult a healthcare professional for personal medical advice."`;
  contents.push({ role: 'user', parts: [{ text: systemPreamble }] });

  for (const m of recent) {
    const role = m.sender === 'user' ? 'user' : 'model';
    contents.push({ role, parts: [{ text: String(m.text || '') }] });
  }
  // Add latest user input if not present yet
  if (userInput) {
    contents.push({ role: 'user', parts: [{ text: String(userInput) }] });
  }
  return contents;
}

export async function generateChatCompletion(history, userInput, options = {}) {
  if (!API_KEY) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }

  // v1beta tends to support wider model set client-side
  const base = 'https://generativelanguage.googleapis.com/v1beta/models';

  const body = {
    contents: buildContents(history, userInput),
    systemInstruction: {
      role: 'system',
      parts: [{ text: `You are a precise AI Health Assistant. Provide differential diagnosis-style output with:
1) Key observations
2) Most likely causes (bullet list)
3) Risk level (Low/Moderate/High) and red flags
4) Action plan: home care vs seek care
Tailor to the user's symptoms, avoid generic advice, and keep to 8-12 concise bullets total.` }],
    },
    generationConfig: {
      temperature: 0.3,
      topP: 0.8,
      topK: 40,
      maxOutputTokens: 640,
      ...options.generationConfig,
    },
  };

  let res;
  let lastTxt = '';
  let lastStatus = 0;
  const model = await getChatModel();
  if (!model) {
    const err = new Error('GEMINI_NO_CHAT_MODEL_AVAILABLE');
    throw err;
  }
  const url = `${base}/${model}:generateContent?key=${API_KEY}`;
  debugLog('POST /chat', { model, promptLength: JSON.stringify(body).length });
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    debugLog('Network error', networkErr);
    throw networkErr;
  }
  lastStatus = res.status;
  if (!res.ok) {
    lastTxt = await res.text().catch(() => '');
    debugLog('Non-OK response', lastStatus, lastTxt.slice(0, 200));
  }
  if (!res || !res.ok) {
    const err = new Error(`GEMINI_HTTP_${lastStatus}`);
    err.details = lastTxt;
    throw err;
  }

  let data;
  try {
    data = await res.json();
  } catch (parseErr) {
    debugLog('JSON parse error', parseErr);
    throw parseErr;
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('')
    || 'Sorry, I could not generate a response right now.';
  debugLog('Response received', { status, chars: text.length });
  return text;
}
