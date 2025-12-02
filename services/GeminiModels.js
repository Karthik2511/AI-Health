import Constants from 'expo-constants';

const API_KEY =
  Constants?.expoConfig?.extra?.EXPO_PUBLIC_GEMINI_API_KEY ||
  process.env.EXPO_PUBLIC_GEMINI_API_KEY;

let cache = null;
let attempted = false;

function debugLog(...args) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.log('[GeminiModels]', ...args);
  }
}

async function tryList(endpoint) {
  const url = `${endpoint}?key=${API_KEY}`;
  let res;
  try { res = await fetch(url); } catch (e) {
    debugLog('Network error listing models', endpoint, e?.message);
    return { ok: false, models: [], error: e?.message };
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    debugLog('List models non-ok', endpoint, res.status, txt.slice(0,120));
    return { ok: false, models: [], status: res.status, body: txt };
  }
  let json;
  try { json = await res.json(); } catch (e) {
    debugLog('List models parse error', e?.message);
    return { ok: false, models: [], error: 'PARSE' };
  }
  const models = Array.isArray(json?.models) ? json.models : [];
  return { ok: true, models };
}

async function fetchModels() {
  if (!API_KEY) throw new Error('GEMINI_API_KEY_MISSING');
  if (cache) return cache;
  if (attempted) return [];
  attempted = true;
  // Try v1 first then v1beta
  const order = [
    'https://generativelanguage.googleapis.com/v1/models',
    'https://generativelanguage.googleapis.com/v1beta/models',
  ];
  for (const ep of order) {
    const res = await tryList(ep);
    if (res.ok && res.models.length) {
      cache = res.models;
      debugLog('Discovered models', cache.map(m => m.name));
      return cache;
    }
  }
  debugLog('No models discovered; will use offline simulations');
  cache = [];
  return cache;
}

function pickFirst(models, predicates) {
  for (const pred of predicates) {
    const found = models.find(pred);
    if (found) return found.name.replace('models/', '');
  }
  return null;
}

export async function getChatModel() {
  const models = await fetchModels();
  const name = pickFirst(models, [
    m => m.name.endsWith('/gemini-1.5-pro') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.endsWith('/gemini-1.5-flash') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.includes('pro') && (m.supportedGenerationMethods||[]).includes('generateContent'),
  ]);
  return name;
}

export async function getVisionModel() {
  const models = await fetchModels();
  const name = pickFirst(models, [
    m => m.name.endsWith('/gemini-1.5-flash') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.includes('vision') && (m.supportedGenerationMethods||[]).includes('generateContent'),
  ]);
  return name;
}

export async function getAudioModel() {
  // Audio is supported by 1.5 family; pick flash first
  const models = await fetchModels();
  const name = pickFirst(models, [
    m => m.name.endsWith('/gemini-1.5-flash') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.endsWith('/gemini-1.5-pro') && (m.supportedGenerationMethods||[]).includes('generateContent'),
  ]);
  return name;
}

export function clearModelCache() { cache = null; }
