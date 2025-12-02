import { Platform } from 'react-native';

let AppleHealthKit = null;

const PERMS = {
  permissions: {
    read: [
      'StepCount',
      'HeartRate',
      'ActiveEnergyBurned',
      'DistanceWalkingRunning',
      'SleepAnalysis',
      'Height',
      'BodyMass'
    ],
    write: []
  }
};

class AppleHealthService {
  constructor() {
    this.isConnected = false;
  }

  async connect() {
    if (Platform.OS !== 'ios') return { success: false, message: 'Apple Health is iOS only' };

    try {
      const mod = await import('react-native-health');
      AppleHealthKit = mod.default;
    } catch {
      return { success: false, message: 'Requires iOS dev/standalone build (not Expo Go)' };
    }

    return new Promise((resolve) => {
      AppleHealthKit.initHealthKit(PERMS, (err) => {
        if (err) return resolve({ success: false, message: String(err) });
        this.isConnected = true;
        resolve({ success: true, message: 'HealthKit authorized' });
      });
    });
  }

  async getAllHealthData() {
    if (!this.isConnected || !AppleHealthKit) return this.getSimulatedHealthData();

    const end = new Date();
    const start = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [steps, hr, cal, dist] = await Promise.all([
      this.getSteps(start, end),
      this.getHeartRateAvg(start, end),
      this.getCalories(start, end),
      this.getDistance(start, end)
    ]);

    return {
      steps,
      heartRate: hr,
      calories: cal,
      distance: dist,
      lastSync: new Date().toISOString(),
      source: 'Apple HealthKit'
    };
  }

  getSteps(startDate, endDate) {
    return new Promise((resolve) => {
      AppleHealthKit.getDailyStepCountSamples(
        { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
        (err, results = []) => {
          if (err) return resolve(0);
          const total = results.reduce((s, d) => s + (d.value || 0), 0);
          resolve(total);
        }
      );
    });
  }

  getHeartRateAvg(startDate, endDate) {
    return new Promise((resolve) => {
      AppleHealthKit.getHeartRateSamples(
        { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
        (err, results = []) => {
          if (err || results.length === 0) return resolve(0);
          const avg = Math.round(results.reduce((s, r) => s + (r.value || 0), 0) / results.length);
          resolve(avg);
        }
      );
    });
  }

  getCalories(startDate, endDate) {
    return new Promise((resolve) => {
      AppleHealthKit.getActiveEnergyBurned(
        { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
        (err, results = []) => {
          if (err) return resolve(0);
          const total = Math.round(results.reduce((s, r) => s + (r.value || 0), 0));
          resolve(total);
        }
      );
    });
  }

  getDistance(startDate, endDate) {
    return new Promise((resolve) => {
      AppleHealthKit.getDistanceWalkingRunning(
        { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
        (err, results = []) => {
          if (err) return resolve(0);
          const meters = results.reduce((s, r) => s + (r.value || 0), 0);
          resolve(Math.round((meters / 1000) * 10) / 10);
        }
      );
    });
  }

  getSimulatedHealthData() {
    const v = () => (Math.random() - 0.5) * 0.2;
    return {
      steps: Math.round(8000 * (1 + v())),
      heartRate: Math.round(72 * (1 + v())),
      calories: Math.round(2000 * (1 + v())),
      distance: Math.round(5.5 * (1 + v()) * 10) / 10,
      lastSync: new Date().toISOString(),
      source: 'Simulated Data (iOS)'
    };
  }
}

export default new AppleHealthService();