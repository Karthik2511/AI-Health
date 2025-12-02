# Google Gemini setup for AI Health Assistant

This project can use Google Gemini for the chat assistant. If no key is configured, the app falls back to an offline rules-based assistant.

## 1) Create an API key
- Go to https://aistudio.google.com/app/apikey
- Create a new API key. Keep it safe.

## 2) Configure the key in Expo
For local Expo Go and EAS builds, set an environment variable named `EXPO_PUBLIC_GEMINI_API_KEY`.

- Create or update your `.env` file (note this is public in client apps):

```
EXPO_PUBLIC_GEMINI_API_KEY=your_gemini_api_key_here
```

- Ensure `app.json` has an `extra` section exposing the key (already configured in this repo):

```
"extra": {
  "EXPO_PUBLIC_GEMINI_API_KEY": "${EXPO_PUBLIC_GEMINI_API_KEY}"
}
```

- Restart Expo for changes to take effect:

```
npx expo start -c
```

## 3) Usage
- When the key is present, the chat header shows: `Online • Gemini`.
- Messages are sent to the Gemini `gemini-1.5-flash` model via the public REST API.
- On any error (network, quota), the assistant falls back to the offline helper.

## Security note
Exposing API keys in client apps is not secure for production. For production:
- Add a small backend proxy to store the key server-side
- Implement authentication and rate limiting
- Forward chat requests from the app to your backend
