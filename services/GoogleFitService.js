import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';

WebBrowser.maybeCompleteAuthSession();

const SCOPES = [
  'openid', 'email', 'profile',
  // Activity / steps / distance
  'https://www.googleapis.com/auth/fitness.activity.read',
  'https://www.googleapis.com/auth/fitness.location.read',
  'https://www.googleapis.com/auth/fitness.body.read',
  // Heart rate & sleep
  'https://www.googleapis.com/auth/fitness.heart_rate.read',
  'https://www.googleapis.com/auth/fitness.sleep.read'
];

const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke'
};

class GoogleFitService {
  constructor() {
    this.isConnected = false;
    this.accessToken = null;
    this.refreshToken = null;
    this.user = null;
    this.lastSync = null;

    this.inExpoGo = Constants.appOwnership === 'expo';
    const scheme = Constants.expoConfig?.scheme || 'aihealth';
    // Ensure stable redirect URIs for Expo Go vs standalone builds
    this.redirectUri = this.inExpoGo
      ? AuthSession.makeRedirectUri({ useProxy: true })
      : AuthSession.makeRedirectUri({ scheme, native: `${scheme}://redirect` });
  }

  get clientId() {
    return (
      Constants?.expoConfig?.extra?.EXPO_PUBLIC_GOOGLE_OAUTH_CLIENT_ID ||
      process.env.EXPO_PUBLIC_GOOGLE_OAUTH_CLIENT_ID ||
      ''
    );
  }

  async connectToGoogleFit() {
    try {
      if (!this.clientId) {
        return { success: false, message: 'Missing EXPO_PUBLIC_GOOGLE_OAUTH_CLIENT_ID' };
      }

      // Helpful logs to configure Google OAuth correctly
      console.log('[GoogleFit] Using clientId:', this.clientId);
      console.log('[GoogleFit] Redirect URI:', this.redirectUri, 'inExpoGo=', this.inExpoGo);

      const request = new AuthSession.AuthRequest({
        clientId: this.clientId,
        scopes: SCOPES,
        redirectUri: this.redirectUri,
        responseType: AuthSession.ResponseType.Code,
        usePKCE: true,
        extraParams: { access_type: 'offline', prompt: 'consent' }
      });

      await request.makeAuthUrlAsync(discovery);

      const result = await request.promptAsync(discovery, {
        useProxy: this.inExpoGo,
        redirectUri: this.redirectUri,
        showInRecents: false,
        createTask: false
      });

      if (result.type === 'cancel') {
        return { success: false, message: 'Authentication cancelled by user' };
      }
      if (result.type === 'error') {
        return { success: false, message: `OAuth error: ${result.error?.message || 'Unknown error'}` };
      }
      if (result.type !== 'success' || !result.params?.code) {
        return { success: false, message: 'Authentication failed - no authorization code received' };
      }

      const tokens = await AuthSession.exchangeCodeAsync(
        {
          code: result.params.code,
          clientId: this.clientId,
          redirectUri: this.redirectUri,
          extraParams: { code_verifier: request.codeVerifier || '' }
        },
        discovery
      );

      if (!tokens?.accessToken) {
        return { success: false, message: 'Token exchange failed - no access token received' };
      }

      this.accessToken = tokens.accessToken;
      this.refreshToken = tokens.refreshToken || null;
      this.isConnected = true;

      try {
        const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: { Authorization: `Bearer ${this.accessToken}` }
        });
        this.user = userResponse.ok ? await userResponse.json() : { name: 'Google Fit User' };
      } catch {
        this.user = { name: 'Google Fit User' };
      }

      return { success: true, user: this.user, message: `Connected to Google Fit as ${this.user.name || 'User'}` };
    } catch (error) {
      const dbg = this._formatError(error);
      console.error('[GoogleFit] Connection error:', dbg);
      return { success: false, message: `Connection failed: ${dbg}` };
    }
  }

  async disconnectFromGoogleFit() {
    try {
      if (this.accessToken) {
        await fetch(discovery.revocationEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `token=${this.accessToken}`
        });
      }
    } catch {}
    this.isConnected = false;
    this.accessToken = null;
    this.refreshToken = null;
    this.user = null;
    return { success: true, message: 'Disconnected from Google Fit' };
  }

  async refreshAccessToken() {
    if (!this.refreshToken) throw new Error('No refresh token available. Reconnect to Google Fit.');

    const response = await fetch(discovery.tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        refresh_token: this.refreshToken,
        grant_type: 'refresh_token'
      })
    });

    if (!response.ok) throw new Error(`Token refresh failed: ${response.status}`);
    const tokens = await response.json();
    if (!tokens.access_token) throw new Error('No access token in refresh response');
    this.accessToken = tokens.access_token;
    if (tokens.refresh_token) this.refreshToken = tokens.refresh_token;
    return this.accessToken;
  }

  async aggregate(body) {
    if (!this.isConnected || !this.accessToken) throw new Error('Not connected to Google Fit.');
    const debug = process.env.EXPO_PUBLIC_GFIT_DEBUG === '1';

    const doFetch = async () => {
      if (debug) console.log('[GoogleFit] aggregate request body:', JSON.stringify(body));
      return fetch('https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    };

    let response = await doFetch();
    if (response.status === 401 && this.refreshToken) {
      if (debug) console.warn('[GoogleFit] 401 received, attempting token refresh');
      await this.refreshAccessToken();
      response = await doFetch();
    }
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      // Surface common misconfigurations to help troubleshooting
      if (/insufficientPermissions|invalid_grant|redirect_uri/i.test(text)) {
        console.error('[GoogleFit] Hint: Check OAuth clientId, redirect URI and scopes in Google Cloud Console.');
        console.error('[GoogleFit] redirectUri used:', this.redirectUri);
      }
      if (debug) console.error('[GoogleFit] Aggregate failed:', response.status, response.statusText, text.slice(0, 300));
      throw new Error(`Google Fit API error ${response.status}: ${response.statusText}`);
    }
    const json = await response.json();
    if (debug) console.log('[GoogleFit] aggregate response buckets:', json?.bucket?.length || 0);
    return json;
  }

  async getStepsData(start, end) {
    try {
      const data = await this.aggregate({
        aggregateBy: [{ dataTypeName: 'com.google.step_count.delta' }],
        bucketByTime: { durationMillis: 86400000 },
        startTimeMillis: start,
        endTimeMillis: end
      });
      return this.parseStepsData(data);
    } catch {
      return { total: 0 };
    }
  }

  async getHeartRateData(start, end) {
    try {
      const data = await this.aggregate({
        aggregateBy: [{ dataTypeName: 'com.google.heart_rate.bpm' }],
        bucketByTime: { durationMillis: 3600000 },
        startTimeMillis: start,
        endTimeMillis: end
      });
      return this.parseHeartRateData(data);
    } catch {
      return { average: 0 };
    }
  }

  async getCaloriesData(start, end) {
    try {
      const data = await this.aggregate({
        aggregateBy: [{ dataTypeName: 'com.google.calories.expended' }],
        bucketByTime: { durationMillis: 86400000 },
        startTimeMillis: start,
        endTimeMillis: end
      });
      return this.parseCaloriesData(data);
    } catch {
      return { total: 0 };
    }
  }

  async getDistanceData(start, end) {
    try {
      const data = await this.aggregate({
        aggregateBy: [{ dataTypeName: 'com.google.distance.delta' }],
        bucketByTime: { durationMillis: 86400000 },
        startTimeMillis: start,
        endTimeMillis: end
      });
      return this.parseDistanceData(data);
    } catch {
      return { total: 0 };
    }
  }

  async getAllHealthData() {
    if (!this.isConnected || !this.accessToken) return this.getSimulatedHealthData();

    const end = Date.now();
    const start = end - 24 * 60 * 60 * 1000;

    const [stepsR, hrR, calR, distR] = await Promise.allSettled([
      this.getStepsData(start, end),
      this.getHeartRateData(start, end),
      this.getCaloriesData(start, end),
      this.getDistanceData(start, end)
    ]);

    const result = {
      steps: stepsR.status === 'fulfilled' ? stepsR.value.total || 0 : 0,
      heartRate: hrR.status === 'fulfilled' ? hrR.value.average || 0 : 0,
      calories: calR.status === 'fulfilled' ? calR.value.total || 0 : 0,
      distance: distR.status === 'fulfilled' ? distR.value.total || 0 : 0,
      lastSync: new Date().toISOString(),
      source: 'Google Fit API'
    };
    this.lastSync = result.lastSync;
    return result;
  }

  parseStepsData(d) {
    let total = 0;
    d?.bucket?.forEach((b) => {
      b?.dataset?.forEach((ds) => {
        ds?.point?.forEach((p) => {
          const v = p?.value?.[0]?.intVal;
          if (typeof v === 'number' && v >= 0) total += v;
        });
      });
    });
    return { total };
  }

  parseHeartRateData(d) {
    const vals = [];
    d?.bucket?.forEach((b) => {
      b?.dataset?.forEach((ds) => {
        ds?.point?.forEach((p) => {
          const v = p?.value?.[0]?.fpVal;
          if (typeof v === 'number' && v > 0 && v < 300) vals.push(v);
        });
      });
    });
    const avg = vals.length ? Math.round(vals.reduce((s, x) => s + x, 0) / vals.length) : 0;
    return { average: avg };
  }

  parseCaloriesData(d) {
    let total = 0;
    d?.bucket?.forEach((b) => {
      b?.dataset?.forEach((ds) => {
        ds?.point?.forEach((p) => {
          const v = p?.value?.[0]?.fpVal;
          if (typeof v === 'number' && v >= 0) total += v;
        });
      });
    });
    return { total: Math.round(total) };
  }

  parseDistanceData(d) {
    let meters = 0;
    d?.bucket?.forEach((b) => {
      b?.dataset?.forEach((ds) => {
        ds?.point?.forEach((p) => {
          const v = p?.value?.[0]?.fpVal;
          if (typeof v === 'number' && v >= 0) meters += v;
        });
      });
    });
    const km = meters / 1000;
    return { total: Math.round(km * 10) / 10 };
  }

  getSimulatedHealthData() {
    const v = () => (Math.random() - 0.5) * 0.2;
    return {
      steps: Math.round(8500 * (1 + v())),
      heartRate: Math.round(72 * (1 + v())),
      calories: Math.round(2100 * (1 + v())),
      distance: Math.round(6.2 * (1 + v()) * 10) / 10,
      lastSync: new Date().toISOString(),
      source: 'Simulated Data (Demo)'
    };
  }

  isHealthConnected() {
    return this.isConnected && !!this.accessToken;
  }

  // Compatibility for UI expecting getConnectionStatus()
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      lastSync: this.lastSync,
      hasAccessToken: !!this.accessToken,
      hasRefreshToken: !!this.refreshToken
    };
  }

  getUserInfo() {
    return this.user;
  }

  _formatError(e) {
    if (!e) return 'Unknown error';
    if (typeof e === 'string') return e;
    return e.message || JSON.stringify(e);
  }
}

export default new GoogleFitService();