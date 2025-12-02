import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Dimensions, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography } from '../theme';
// Monochrome soft UI for home screen
import GoogleFitService from '../services/GoogleFitService';

const { width } = Dimensions.get('window');

export default function HomeScreen({ navigation }) {
  const [googleFitData, setGoogleFitData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [todayStats, setTodayStats] = useState({
    steps: 8547,
    heartRate: 72,
    calories: 2156,
    distance: 6.2
  });

  // On mount, show current connection state
  useEffect(() => {
    const status = GoogleFitService.getConnectionStatus();
    if (status.isConnected) {
      setGoogleFitData({ connected: true, lastSync: new Date(status.lastSync).toLocaleTimeString() });
      refreshFromGoogleFit();
    }
  }, []);

  const connectGoogleFit = async () => {
    try {
      setRefreshing(true);
      const res = await GoogleFitService.connectToGoogleFit();
      if (res.success) {
        setGoogleFitData({ connected: true, lastSync: new Date().toLocaleTimeString() });
        await refreshFromGoogleFit();
        Alert.alert('Success', 'Connected to Google Fit');
      } else {
        Alert.alert('Google Fit', res.message || 'Unable to connect.');
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to connect to Google Fit');
    } finally {
      setRefreshing(false);
    }
  };

  const refreshFromGoogleFit = async () => {
    try {
      const data = await GoogleFitService.getAllHealthData();
      setTodayStats({
        steps: Number(data.steps) || 0,
        heartRate: Number(data.heartRate) || 0,
        calories: Number(data.calories) || 0,
        distance: Number(data.distance) || 0,
      });
      setGoogleFitData((prev) => ({ ...(prev || {}), connected: GoogleFitService.getConnectionStatus().isConnected, lastSync: new Date().toLocaleTimeString() }));
    } catch (_) {}
  };

  const onRefresh = () => {
    if (GoogleFitService.getConnectionStatus().isConnected) {
      setRefreshing(true);
      refreshFromGoogleFit().finally(() => setRefreshing(false));
    } else {
      // Keep local demo refresh if not connected
      setRefreshing(true);
      setTimeout(() => setRefreshing(false), 800);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
    <ScrollView
      contentContainerStyle={{ paddingBottom: 80 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.logoBadge}>
          <Ionicons name="medical" size={24} color="#000" />
        </View>
        <View style={{ marginTop: 10 }}>
          <Text style={styles.title}>AI Health Detection</Text>
          <Text style={styles.subtitle}>Your health overview</Text>
        </View>
      </View>

      {/* Google Fit Connection Status */}
      <View style={styles.connectionCard}>
        <View style={styles.connectionHeader}>
          <Ionicons 
            name={googleFitData?.connected ? "checkmark-circle" : "ellipse-outline"} 
            size={24} 
            color="#000" 
          />
          <Text style={styles.connectionText}>
            {googleFitData?.connected ? "Google Fit Connected" : "Connect Google Fit"}
          </Text>
        </View>
        {!googleFitData?.connected ? (
          <TouchableOpacity style={styles.connectButton} onPress={connectGoogleFit}>
            <Ionicons name="link" size={20} color="#000" />
            <Text style={styles.connectButtonTextPlain}>Connect Now</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.connectedRow}>
            <Text style={styles.lastSync}>Last sync: {googleFitData.lastSync}</Text>
            <TouchableOpacity style={styles.refreshBtn} onPress={refreshFromGoogleFit}>
              <Ionicons name="refresh" size={16} color="#000" />
              <Text style={styles.refreshBtnText}>Refresh Data</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Today's Health Stats */}
      <View style={styles.statsSection}>
        <Text style={styles.sectionTitle}>Today's Health Overview</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Ionicons name="walk" size={28} color="#000" />
            <Text style={styles.statNumber}>{todayStats.steps.toLocaleString()}</Text>
            <Text style={styles.statLabel}>Steps</Text>
          </View>
          
          <View style={styles.statCard}>
            <Ionicons name="heart" size={28} color="#000" />
            <Text style={styles.statNumber}>{todayStats.heartRate}</Text>
            <Text style={styles.statLabel}>BPM</Text>
          </View>
          
          <View style={styles.statCard}>
            <Ionicons name="flame" size={28} color="#000" />
            <Text style={styles.statNumber}>{todayStats.calories}</Text>
            <Text style={styles.statLabel}>Calories</Text>
          </View>
          
          <View style={styles.statCard}>
            <Ionicons name="location" size={28} color="#000" />
            <Text style={styles.statNumber}>{todayStats.distance} km</Text>
            <Text style={styles.statLabel}>Distance</Text>
          </View>
        </View>
      </View>
      
      {/* Enhanced Quick Actions */}
      <View style={styles.quickActions}>
        <Text style={styles.sectionTitle}>AI Health Tools</Text>
        <View style={styles.actionsGrid}>
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => navigation.navigate('Symptoms')}
          >
            <View style={styles.actionIconContainer}> 
              <Ionicons name="thermometer" size={24} color="#000" />
            </View>
            <Text style={styles.actionText}>Symptom Checker</Text>
            <Text style={styles.actionSubtext}>AI-powered diagnosis</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => navigation.navigate('Voice')}
          >
            <View style={styles.actionIconContainer}> 
              <Ionicons name="mic" size={24} color="#000" />
            </View>
            <Text style={styles.actionText}>Voice Analysis</Text>
            <Text style={styles.actionSubtext}>Cough & breath analysis</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => navigation.navigate('Image')}
          >
            <View style={styles.actionIconContainer}> 
              <Ionicons name="camera" size={24} color="#000" />
            </View>
            <Text style={styles.actionText}>Image Diagnosis</Text>
            <Text style={styles.actionSubtext}>Skin & symptom detection</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => navigation.navigate('Wearable')}
          >
            <View style={styles.actionIconContainer}> 
              <Ionicons name="watch" size={24} color="#000" />
            </View>
            <Text style={styles.actionText}>Wearable Data</Text>
            <Text style={styles.actionSubtext}>Real-time monitoring</Text>
          </TouchableOpacity>
        </View>
      </View>
      
      {/* Enhanced AI Chat */}
      <View style={styles.aiChatSection}>
        <TouchableOpacity 
          style={styles.chatButtonPlain}
          onPress={() => navigation.navigate('Chat')}
        >
          <View style={styles.chatGradientPlain}>
            <Ionicons name="chatbubbles" size={28} color="#000" />
            <View style={styles.chatTextContainer}>
              <Text style={styles.chatTextPlain}>Ask AI Health Assistant</Text>
              <Text style={styles.chatSubtextPlain}>Get instant medical guidance</Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color="#000" />
          </View>
        </TouchableOpacity>
      </View>

      {/* Health Tips Section */}
      <View style={styles.tipsSection}>
        <Text style={styles.sectionTitle}>Daily Health Tips</Text>
        <View style={styles.tipCard}>
          <Ionicons name="bulb" size={24} color="#000" />
          <View style={styles.tipContent}>
            <Text style={styles.tipText}>Stay hydrated! Drink at least 8 glasses of water daily.</Text>
            <Text style={styles.tipTime}>2 hours ago</Text>
          </View>
        </View>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderColor: '#e6e6e6',
  },
  logoBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 10,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  versionBadge: {
    marginTop: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  versionText: {
    color: '#f0f4ff',
    fontSize: 12,
    fontWeight: '600',
  },
  connectionCard: {
    backgroundColor: '#fff',
    margin: 20,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  connectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  connectionText: {
    fontSize: 18,
    fontWeight: '600',
    marginLeft: 10,
    color: '#333',
  },
  connectButton: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  connectButtonTextPlain: {
    color: '#000',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  lastSync: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
  },
  statsSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  connectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  refreshBtnText: {
    marginLeft: 6,
    color: '#000',
    fontSize: 12,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statCard: {
    width: (width - 60) / 2,
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 10,
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  quickActions: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: (width - 60) / 2,
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 15,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  actionIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  actionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    textAlign: 'center',
    marginBottom: 5,
  },
  actionSubtext: {
    fontSize: 12,
    color: '#000',
    opacity: 0.7,
    textAlign: 'center',
  },
  aiChatSection: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  chatButtonPlain: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  chatGradientPlain: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    gap: 10,
  },
  chatTextContainer: {
    flex: 1,
    marginLeft: 15,
  },
  chatTextPlain: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000',
  },
  chatSubtextPlain: {
    fontSize: 13,
    color: '#000',
    opacity: 0.7,
    marginTop: 2,
  },
  tipsSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  tipCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  tipContent: {
    flex: 1,
    marginLeft: 15,
  },
  tipText: {
    fontSize: 16,
    color: '#000',
    lineHeight: 22,
  },
  tipTime: {
    fontSize: 12,
    color: '#000',
    opacity: 0.7,
    marginTop: 5,
  },
});