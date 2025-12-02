import 'dotenv/config';

export default ({ config }) => ({
  ...config,
  scheme: 'aihealth',
  extra: {
    ...config.extra,
    EXPO_PUBLIC_GEMINI_API_KEY: process.env.EXPO_PUBLIC_GEMINI_API_KEY,
    EXPO_PUBLIC_GOOGLE_OAUTH_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_OAUTH_CLIENT_ID
  },
  plugins: [
    ...(config.plugins || []),
    'expo-font',
    'expo-web-browser'
  ]
});