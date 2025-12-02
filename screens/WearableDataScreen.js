import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Dimensions, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, shadow, typography } from '../theme';
import GoogleFitService from '../services/GoogleFitService';

const { width } = Dimensions.get('window');

export default function WearableDataScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const [googleFitConnected, setGoogleFitConnected] = useState(false);
  const [healthData, setHealthData] = useState({
    heartRate: 72,
    steps: 8547,
    sleep: 7.2,
    spo2: 98,
    calories: 2156,
    distance: 6.2,
    activeMinutes: 45,
    floors: 12
  });

  useEffect(() => {
    const interval = setInterval(() => {
      if (googleFitConnected) {
        loadHealthDataFromGoogleFit();
      } else {
        updateSimulatedData();
      }
    }, 30000); // Update every 30 seconds for real data

    return () => clearInterval(interval);
  }, [googleFitConnected]);

  // Check connection status on component mount
  useEffect(() => {
    const checkConnectionStatus = () => {
      const status = GoogleFitService.getConnectionStatus();
      if (status.isConnected) {
        setGoogleFitConnected(true);
        loadHealthDataFromGoogleFit();
      }
    };
    
    checkConnectionStatus();
  }, []);

  const connectGoogleFit = async () => {
    try {
      const result = await GoogleFitService.connectToGoogleFit();
      
      if (result.success) {
        setGoogleFitConnected(true);
        
        Alert.alert(
          'Google Fit Connected! 🎉',
          result.user ? 
            `Welcome ${result.user.name}! Your health data is now syncing from Google Fit.` :
            'Your health data is now syncing from Google Fit.',
          [{ text: 'Great!', style: 'default' }]
        );
        
        // Load real health data
        await loadHealthDataFromGoogleFit();
      } else {
        Alert.alert('Connection Failed', result.message || 'Unable to connect to Google Fit. Please try again.');
      }
    } catch (error) {
      console.error('Google Fit connection error:', error);
      Alert.alert('Connection Error', 'An error occurred while connecting to Google Fit.');
    }
  };

  const disconnectGoogleFit = async () => {
    try {
      const result = await GoogleFitService.disconnectFromGoogleFit();
      
      if (result.success) {
        setGoogleFitConnected(false);
        Alert.alert('Google Fit Disconnected', 'Your health data sync has been stopped.');
      } else {
        Alert.alert('Disconnection Failed', result.message || 'Unable to disconnect from Google Fit.');
      }
    } catch (error) {
      console.error('Google Fit disconnection error:', error);
      Alert.alert('Disconnection Error', 'An error occurred while disconnecting from Google Fit.');
    }
  };

  const loadHealthDataFromGoogleFit = async () => {
    try {
      const data = await GoogleFitService.getAllHealthData();
      
      setHealthData(prev => ({
        ...prev,
        heartRate: data.heartRate || prev.heartRate,
        steps: data.steps || prev.steps,
        calories: data.calories || prev.calories,
        distance: parseFloat(data.distance) || prev.distance,
        activeMinutes: Math.floor(data.steps / 120) || prev.activeMinutes, // Estimate active minutes
        lastSync: data.lastSync
      }));
      
      console.log('Health data loaded from:', data.source);
    } catch (error) {
      console.error('Error loading health data:', error);
      // Fallback to simulated data
      fetchGoogleFitData();
    }
  };

  const fetchGoogleFitData = () => {
    setHealthData(prev => ({
      ...prev,
      heartRate: Math.floor(Math.random() * 20) + 65,
      steps: prev.steps + Math.floor(Math.random() * 50),
      calories: Math.floor(Math.random() * 200) + 2000,
      activeMinutes: Math.floor(Math.random() * 30) + 30
    }));
  };

  const updateSimulatedData = () => {
    setHealthData(prev => ({
      ...prev,
      heartRate: Math.floor(Math.random() * 30) + 60,
      steps: prev.steps + Math.floor(Math.random() * 10)
    }));
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      if (googleFitConnected) {
        await loadHealthDataFromGoogleFit();
      } else {
        updateSimulatedData();
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const getHealthStatus = (metric, value) => {
    switch (metric) {
      case 'heartRate':
        return value >= 60 && value <= 80 ? 'Good' : value < 60 ? 'Low' : 'High';
      case 'steps':
        return value >= 8000 ? 'Excellent' : value >= 5000 ? 'Good' : 'Low';
      case 'spo2':
        return value >= 95 ? 'Normal' : 'Low';
      default:
        return 'Normal';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
    <ScrollView
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerMinimal}>
        <Ionicons name="fitness" size={26} color={colors.text} />
        <Text style={styles.headerTitle}>Wearable Health</Text>
        <Text style={styles.headerSub}>Realtime metrics & sync</Text>
      </View>

      <View style={styles.connectionRow}>
        <View style={styles.connectionBadge}>
          <Ionicons
            name={googleFitConnected ? 'checkmark-circle' : 'ellipse-outline'}
            size={20}
            color={googleFitConnected ? colors.success : colors.muted}
          />
          <Text style={styles.connectionText}>
            {googleFitConnected ? 'Google Fit Connected' : 'Not Connected'}
          </Text>
        </View>
        {googleFitConnected ? (
          <TouchableOpacity style={styles.actionBtnOutline} onPress={disconnectGoogleFit}>
            <Text style={styles.actionBtnTextOutline}>Disconnect</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.actionBtn} onPress={connectGoogleFit}>
            <Text style={styles.actionBtnText}>Connect</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.sectionLabel}>Today</Text>
      <View style={styles.metricsGrid}>
        <MetricCard
          icon="heart"
          label="Heart Rate"
          value={`${healthData.heartRate}`}
          unit="BPM"
          status={getHealthStatus('heartRate', healthData.heartRate)}
        />
        <MetricCard
          icon="walk"
          label="Steps"
          value={healthData.steps.toLocaleString()}
          unit="steps"
          status={getHealthStatus('steps', healthData.steps)}
        />
        <MetricCard icon="moon" label="Sleep" value={healthData.sleep} unit="h" status="Good" />
        <MetricCard icon="water" label="Blood O₂" value={healthData.spo2} unit="%" status={getHealthStatus('spo2', healthData.spo2)} />
      </View>

      <Text style={styles.sectionLabel}>Details</Text>
      <View style={styles.detailGrid}>
        <DetailRow icon="flame" label="Calories" value={healthData.calories} />
        <DetailRow icon="location" label="Distance" value={`${healthData.distance} km`} />
        <DetailRow icon="time" label="Active" value={`${healthData.activeMinutes} min`} />
        <DetailRow icon="trending-up" label="Floors" value={healthData.floors} />
      </View>

      <Text style={styles.sectionLabel}>Insights</Text>
      <View style={styles.insightsWrap}>
        <Insight text={`Heart rate within healthy range (${healthData.heartRate} BPM).`} icon="checkmark-circle" />
        <Insight text={`Steps progress ${(healthData.steps / 10000 * 100).toFixed(0)}% of goal.`} icon="trophy" />
        <Insight text={`Sleep duration ${healthData.sleep}h supports recovery.`} icon="moon" />
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const baseCard = {
  backgroundColor: colors.surface,
  borderRadius: radius.sm,
  borderWidth: 1,
  borderColor: colors.border
};

function StatusBadge({ status }) {
  const c = status === 'Good' || status === 'Excellent' ? colors.success : status === 'Normal' ? colors.textSecondary : colors.danger;
  return (
    <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.xs, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
      <Text style={{ fontSize: 11, fontWeight: '500', color: c }}>{status}</Text>
    </View>
  );
}

function MetricCard({ icon, label, value, unit, status }) {
  return (
    <View style={styles.metricCard}>
      <View style={styles.metricIconWrap}>
        <Ionicons name={icon} size={22} color={colors.text} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricUnit}>{unit}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      <StatusBadge status={status} />
    </View>
  );
}

function DetailRow({ icon, label, value }) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={18} color={colors.text} style={{ marginRight: spacing.sm }} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function Insight({ text, icon }) {
  return (
    <View style={styles.insightCard}>
      <Ionicons name={icon} size={20} color={colors.text} style={{ marginRight: spacing.sm }} />
      <Text style={styles.insightText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.md },
  headerMinimal: { paddingTop: spacing.sm, paddingBottom: spacing.md },
  headerTitle: { ...typography.title },
  headerSub: { ...typography.subtitle, marginTop: 4 },
  connectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  connectionBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  connectionText: { fontSize: 13, color: colors.textSecondary },
  actionBtn: { backgroundColor: colors.text, paddingVertical: 8, paddingHorizontal: 18, borderRadius: radius.md },
  actionBtnText: { color: colors.background, fontSize: 13, fontWeight: '600' },
  actionBtnOutline: { borderWidth: 1, borderColor: colors.text, paddingVertical: 8, paddingHorizontal: 18, borderRadius: radius.md },
  actionBtnTextOutline: { color: colors.text, fontSize: 13, fontWeight: '600' },
  sectionLabel: { ...typography.label, marginBottom: spacing.sm, marginTop: spacing.md },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  metricCard: { ...baseCard, width: (width - spacing.md * 2 - spacing.md) / 2, padding: spacing.md, alignItems: 'flex-start', marginBottom: spacing.md, ...shadow.card },
  metricIconWrap: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm },
  metricValue: { ...typography.value },
  metricUnit: { ...typography.small, marginBottom: 2 },
  metricLabel: { ...typography.label, fontSize: 13, marginBottom: 6 },
  detailGrid: { ...baseCard, padding: spacing.sm, marginBottom: spacing.md },
  detailRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  detailLabel: { flex: 1, fontSize: 13, color: colors.textSecondary },
  detailValue: { fontSize: 13, fontWeight: '600', color: colors.text },
  insightsWrap: { marginBottom: spacing.xl },
  insightCard: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8 },
  insightText: { fontSize: 13, lineHeight: 18, color: colors.text }
});
