// Consolidated Gemini API archive.
// This file bundles previous separate Gemini service modules so you can keep
// them together after migrating to OpenAI. Current app now uses OpenAIService.
// Safe to remove individual Gemini* files if you only retain this archive.

import Constants from 'expo-constants';

// ------------------ Shared API Key ------------------
const GEMINI_API_KEY =
  Constants?.expoConfig?.extra?.EXPO_PUBLIC_GEMINI_API_KEY ||
  process.env.EXPO_PUBLIC_GEMINI_API_KEY;

export const isGeminiConfigured = () => Boolean(GEMINI_API_KEY);
export const isGeminiVisionConfigured = () => Boolean(GEMINI_API_KEY);
export const isGeminiAudioConfigured = () => Boolean(GEMINI_API_KEY);

function log(tag, ...args) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    // eslint-disable-next-line no-console
    console.log(`[GeminiArchive:${tag}]`, ...args);
  }
}

// ------------------ Model Discovery (from GeminiModels.js) ------------------
let _modelCache = null;
let _attemptedList = false;

async function _tryList(endpoint) {
  const url = `${endpoint}?key=${GEMINI_API_KEY}`;
  let res;
  try { res = await fetch(url); } catch (e) {
    log('models', 'network error', e?.message);
    return { ok: false, models: [], error: e?.message };
  }
  if (!res.ok) {
    const txt = await res.text().catch(()=>'');
    log('models', 'non-ok', endpoint, res.status, txt.slice(0,120));
    return { ok: false, models: [], status: res.status };
  }
  let json;
  try { json = await res.json(); } catch (e) {
    log('models', 'parse error', e?.message);
    return { ok: false, models: [] };
  }
  return { ok: true, models: Array.isArray(json?.models) ? json.models : [] };
}

async function _fetchModels() {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY_MISSING');
  if (_modelCache) return _modelCache;
  if (_attemptedList) return [];
  _attemptedList = true;
  const order = [
    'https://generativelanguage.googleapis.com/v1/models',
    'https://generativelanguage.googleapis.com/v1beta/models',
  ];
  for (const ep of order) {
    const r = await _tryList(ep);
    if (r.ok && r.models.length) {
      _modelCache = r.models;
      log('models', 'discovered', _modelCache.map(m=>m.name));
      return _modelCache;
    }
  }
  log('models', 'none discovered');
  _modelCache = [];
  return _modelCache;
}

function _pickFirst(models, predicates) {
  for (const pred of predicates) {
    const found = models.find(pred);
    if (found) return found.name.replace('models/', '');
  }
  return null;
}

export async function getChatModel() {
  const models = await _fetchModels();
  return _pickFirst(models, [
    m => m.name.endsWith('/gemini-1.5-pro') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.endsWith('/gemini-1.5-flash') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.includes('pro') && (m.supportedGenerationMethods||[]).includes('generateContent'),
  ]);
}
export async function getVisionModel() {
  const models = await _fetchModels();
  return _pickFirst(models, [
    m => m.name.endsWith('/gemini-1.5-flash') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.includes('vision') && (m.supportedGenerationMethods||[]).includes('generateContent'),
  ]);
}
export async function getAudioModel() {
  const models = await _fetchModels();
  return _pickFirst(models, [
    m => m.name.endsWith('/gemini-1.5-flash') && (m.supportedGenerationMethods||[]).includes('generateContent'),
    m => m.name.endsWith('/gemini-1.5-pro') && (m.supportedGenerationMethods||[]).includes('generateContent'),
  ]);
}
export function clearGeminiModelCache() { _modelCache = null; _attemptedList = false; }

// ------------------ Chat (from GeminiService.js) ------------------
function _buildChatContents(history = [], userInput) {
  const contents = [];
  const recent = history.slice(-10);
  const systemPreamble = `You are a careful, helpful AI Health Assistant.
Respond concisely with the following sections:
1) Observations
2) Risk level (Low/Moderate/High)
3) Recommendations (3–5 bullets)
4) When to seek care (red flags)
End with disclaimer.`;
  contents.push({ role: 'user', parts: [{ text: systemPreamble }] });
  for (const m of recent) {
    const role = m.sender === 'user' ? 'user' : 'model';
    contents.push({ role, parts: [{ text: String(m.text||'') }] });
  }
  if (userInput) contents.push({ role: 'user', parts: [{ text: String(userInput) }] });
  return contents;
}

export async function geminiGenerateChatCompletion(history, userInput, options = {}) {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY_MISSING');
  const base = 'https://generativelanguage.googleapis.com/v1beta/models';
  const body = {
    contents: _buildChatContents(history, userInput),
    systemInstruction: {
      role: 'system',
      parts: [{ text: 'Health assistant differential style output.' }],
    },
    generationConfig: {
      temperature: options.temperature ?? 0.3,
      topP: 0.8,
      topK: 40,
      maxOutputTokens: options.maxTokens ?? 640,
    },
  };
  const model = await getChatModel();
  if (!model) throw new Error('GEMINI_NO_CHAT_MODEL_AVAILABLE');
  let res;
  try {
    res = await fetch(`${base}/${model}:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
  } catch (e) { throw e; }
  if (!res.ok) {
    const txt = await res.text().catch(()=> '');
    const err = new Error('GEMINI_HTTP_' + res.status); err.details = txt; throw err;
  }
  const data = await res.json().catch(e=>{ throw e; });
  return data?.candidates?.[0]?.content?.parts?.map(p=>p.text).join('') || 'No response.';
}

// ------------------ Vision (from GeminiVisionService.js) ------------------
export async function analyzeImageWithGemini({ base64, mimeType='image/jpeg' }, promptText='Analyze this medical image.') {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY_MISSING');
  const base = 'https://generativelanguage.googleapis.com/v1beta/models';
  const body = { contents: [ { role:'user', parts:[ { text: promptText }, { inlineData:{ data: base64, mimeType } } ] } ], generationConfig:{ temperature:0.6, maxOutputTokens:512 } };
  const model = await getVisionModel();
  if (!model) throw new Error('GEMINI_NO_VISION_MODEL_AVAILABLE');
  let res; try { res = await fetch(`${base}/${model}:generateContent?key=${GEMINI_API_KEY}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) }); } catch(e){ throw e; }
  if (!res.ok) { const txt = await res.text().catch(()=> ''); const err=new Error('GEMINI_VISION_HTTP_'+res.status); err.details=txt; throw err; }
  const data = await res.json().catch(e=>{ throw e; });
  return data?.candidates?.[0]?.content?.parts?.map(p=>p.text).join('') || 'No observations.';
}

function _safeJson(text){ try{return JSON.parse(text);}catch{return null;} }
export async function detectImageContext({ base64, mimeType='image/jpeg' }) {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY_MISSING');
  const base = 'https://generativelanguage.googleapis.com/v1beta/models';
  const schema = { region:'eye|face|hand|arm|leg|torso|wound|unknown', primaryCategory:'Skin Conditions|Eye Conditions|Wound Assessment|General Symptoms' };
  const prompt = `Identify body region and category. JSON only: {"region":"${schema.region}","primaryCategory":"${schema.primaryCategory}","confidence":number,"notes":string,"qualityWarnings":string[]}`;
  const body = { contents:[ { role:'user', parts:[ { text: prompt }, { inlineData:{ data: base64, mimeType } } ] } ], generationConfig:{ temperature:0.2, maxOutputTokens:200 } };
  const model = await getVisionModel();
  if (!model) throw new Error('GEMINI_NO_VISION_MODEL_AVAILABLE');
  let res; try { res = await fetch(`${base}/${model}:generateContent?key=${GEMINI_API_KEY}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) }); } catch(e){ throw e; }
  if (!res.ok) { const txt=await res.text().catch(()=> ''); const err=new Error('GEMINI_VISION_HTTP_'+res.status); err.details=txt; throw err; }
  const data = await res.json().catch(e=>{ throw e; });
  const text = data?.candidates?.[0]?.content?.parts?.map(p=>p.text).join('') || '';
  return _safeJson(text.trim()) || { region:'unknown', primaryCategory:'General Symptoms', confidence:50, notes:'Could not parse', qualityWarnings:[] };
}

// ------------------ Audio (from GeminiAudioService.js) ------------------
export async function analyzeAudioWithGemini({ base64, mimeType='audio/m4a', features={} }, promptText) {
  if (!GEMINI_API_KEY) throw new Error('GEMINI_API_KEY_MISSING');
  const base = 'https://generativelanguage.googleapis.com/v1beta/models';
  const defaultPrompt = `Respiratory audio analysis. duration=${features.durationMs||'unknown'}ms size=${features.fileSize||'unknown'} bytes. Classify cough (dry/wet), hoarseness, breathing rhythm.`;
  const body = { contents:[ { role:'user', parts:[ { text: promptText || defaultPrompt }, { inlineData:{ data: base64, mimeType } } ] } ], generationConfig:{ temperature:0.6, maxOutputTokens:400 } };
  const model = await getAudioModel();
  if (!model) throw new Error('GEMINI_NO_AUDIO_MODEL_AVAILABLE');
  let res; try { res = await fetch(`${base}/${model}:generateContent?key=${GEMINI_API_KEY}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}); } catch(e){ throw e; }
  if (!res.ok) { const txt = await res.text().catch(()=> ''); const err=new Error('GEMINI_AUDIO_HTTP_'+res.status); err.details=txt; throw err; }
  const data = await res.json().catch(e=>{ throw e; });
  return data?.candidates?.[0]?.content?.parts?.map(p=>p.text).join('') || 'No observations.';
}

// ------------------ Aggregate Export ------------------
export const GeminiArchive = {
  isGeminiConfigured,
  isGeminiVisionConfigured,
  isGeminiAudioConfigured,
  getChatModel,
  getVisionModel,
  getAudioModel,
  clearGeminiModelCache,
  geminiGenerateChatCompletion,
  analyzeImageWithGemini,
  detectImageContext,
  analyzeAudioWithGemini,
};

export default GeminiArchive;
