import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  chat: 'aihealth.chat.history.v1',
  vision: 'aihealth.vision.history.v1',
};

// Generic helpers
async function saveJSON(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}

async function loadJSON(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

async function remove(key) {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {}
}

// Chat history
export async function loadChatHistory() {
  return loadJSON(KEYS.chat, null);
}

export async function saveChatHistory(messages) {
  // Keep last 50 messages to control size
  const pruned = Array.isArray(messages) ? messages.slice(-50) : [];
  return saveJSON(KEYS.chat, pruned);
}

export async function clearChatHistory() {
  return remove(KEYS.chat);
}

// Vision analysis history (compact list)
export async function loadVisionHistory() {
  return loadJSON(KEYS.vision, []);
}

export async function addVisionHistoryItem(item) {
  try {
    const current = (await loadVisionHistory()) || [];
    const updated = [item, ...current].slice(0, 10);
    await saveJSON(KEYS.vision, updated);
    return updated;
  } catch (e) {
    return [];
  }
}

export async function clearVisionHistory() {
  return remove(KEYS.vision);
}

export { KEYS };
