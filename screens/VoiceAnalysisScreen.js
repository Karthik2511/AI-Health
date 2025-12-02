import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions, Animated, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import { Audio } from 'expo-av';
import { analyzeAudioHealth, isOpenAIConfigured } from '../services/OpenAIService';

const { width } = Dimensions.get('window');

export default function VoiceAnalysisScreen() {
  const [recording, setRecording] = useState(false);
  const [result, setResult] = useState(null);
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [pulseAnim] = useState(new Animated.Value(1));
  const [waveAnim] = useState(new Animated.Value(0));

  useEffect(() => {
    if (recording) {
      // Pulse animation for recording button
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.3,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Wave animation
      Animated.loop(
        Animated.timing(waveAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        })
      ).start();
    } else {
      pulseAnim.setValue(1);
      waveAnim.setValue(0);
    }
  }, [recording]);

  const analysisTypes = [
    { type: 'Cough Analysis', icon: 'medical-outline' },
    { type: 'Breathing Pattern', icon: 'pulse-outline' },
    { type: 'Voice Quality', icon: 'mic-outline' },
    { type: 'Respiratory Health', icon: 'fitness-outline' }
  ];

  const startRecording = async () => {
    try {
      if (!Audio || !Audio.Recording) {
        Alert.alert('Missing dependency', 'Audio recording requires the expo-av package. Please install it (npm install expo-av) and restart.');
        return;
      }
      setRecording(true);
      setResult(null);
      setAnalysisHistory([]);
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        setRecording(false);
        Alert.alert('Permission needed', 'We need microphone permission to record audio.');
        return;
      }
      // Minimal audio mode config to avoid interruptionModel errors on some devices
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
          staysActiveInBackground: false,
        });
      } catch (_) {
        // continue with defaults if device rejects audio mode
      }
      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(Audio.RECORDING_OPTIONS_PRESET_HIGH_QUALITY);
      await rec.startAsync();
      setTimeout(async () => {
        try { await rec.stopAndUnloadAsync(); } catch (e) {}
        const uri = rec.getURI();
        stopRecording(uri);
      }, 5000);
    } catch (e) {
      setRecording(false);
      Alert.alert('Recording error', e?.message || 'Unknown error');
    }
  };

  const stopRecording = async (uri) => {
    setRecording(false);
    try {
      if (!uri) return;
      const info = await FileSystem.getInfoAsync(uri);
      const features = { fileSize: info.size || 0, durationMs: 5000 };
      const lower = String(uri).toLowerCase();
      const mime = lower.endsWith('.wav') ? 'audio/wav' : lower.endsWith('.mp3') ? 'audio/mpeg' : 'audio/m4a';
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
      if (isOpenAIConfigured()) {
        const text = await analyzeAudioHealth({ base64, mimeType: mime, durationMs: features.durationMs, fileSize: features.fileSize });
        const res = { type: 'Audio Analysis', result: 'See AI observations', confidence: 70, details: text, severity: 'Varies', recommendations: null };
        setResult(res);
        setAnalysisHistory(prev => [res, ...prev.slice(0, 4)]);
      } else {
        Alert.alert('Offline mode', 'Configure OpenAI API key for enhanced audio guidance.');
      }
    } catch (e) {
      Alert.alert('Analysis error', e?.message || 'Failed to analyze audio');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Ionicons name="mic-outline" size={32} color="#000" />
          <Text style={styles.title}>Voice & Cough Analysis</Text>
          <Text style={styles.subtitle}>ChatGPT-powered respiratory health assessment</Text>
        </View>
      </View>

      {/* Recording Section */}
      <View style={styles.section}>
        <View style={styles.recordingContainer}>
          {recording && (
            <View style={styles.waveContainer}>
              {[...Array(5)].map((_, i) => (
                <Animated.View
                  key={i}
                  style={[
                    styles.wave,
                    {
                      transform: [{
                        scaleY: waveAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.3, 1.8],
                        })
                      }],
                      opacity: waveAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.5, 1],
                      }),
                    }
                  ]}
                />
              ))}
            </View>
          )}
          
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity
              style={[styles.recordButton, recording && styles.recordingButton]}
              onPress={recording ? stopRecording : startRecording}
            >
              <View style={styles.recordButtonGradient}>
                <Ionicons 
                  name={recording ? "stop" : "mic"} 
                  size={32} 
                  color="#000" 
                />
              </View>
            </TouchableOpacity>
          </Animated.View>
          
          <Text style={styles.recordingStatus}>
            {recording ? 'Recording... Speak clearly into your device' : 'Tap to start voice analysis'}
          </Text>
        </View>
      </View>

      {/* Analysis Types */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Analysis Capabilities</Text>
        <View style={styles.analysisTypes}>
          {analysisTypes.map((item, index) => (
            <View key={index} style={styles.analysisTypeCard}>
              <View style={styles.analysisTypeIcon}>
                <Ionicons name={item.icon} size={24} color="#000" />
              </View>
              <Text style={styles.analysisTypeText}>{item.type}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Current Analysis Result */}
      {result && (
        <View style={styles.section}>
          <View style={styles.resultContainer}>
            <View style={styles.resultHeader}>
              <Ionicons name="analytics" size={24} color="#000" />
              <Text style={styles.resultTitle}>Analysis Results</Text>
            </View>

            <View style={styles.resultCard}>
              <View style={styles.resultType}>
                <Text style={styles.resultTypeText}>{result.type}</Text>
                <View style={styles.confidenceIndicator}>
                  <Text style={styles.confidenceText}>{result.confidence}% confidence</Text>
                </View>
              </View>

              <Text style={styles.resultText}>{result.result}</Text>
              <Text style={styles.resultDetails}>{result.details}</Text>

              <View style={styles.severityContainer}>
                <Text style={styles.severityLabel}>Severity Level:</Text>
                <View style={styles.severityBadge}>
                  <Text style={styles.severityText}>{result.severity}</Text>
                </View>
              </View>

              {result.recommendations && (
                <View style={styles.recommendationsContainer}>
                  <Text style={styles.recommendationsTitle}>Recommendations</Text>
                  {result.recommendations.map((rec, index) => (
                    <View key={index} style={styles.recommendationItem}>
                      <Ionicons name="checkmark" size={16} color="#000" />
                      <Text style={styles.recommendationText}>{rec}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        </View>
      )}

      {/* Analysis History */}
      {analysisHistory.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Analysis History</Text>
          {analysisHistory.map((item, index) => (
            <View key={index} style={styles.historyItem}>
              <View style={styles.historyHeader}>
                <Text style={styles.historyType}>{item.type}</Text>
                <Text style={styles.historyTime}>
                  {index === 0 ? 'Just now' : `${index * 5} min ago`}
                </Text>
              </View>
              <Text style={styles.historyResult}>{item.result}</Text>
              <View style={styles.historyConfidence}>
                <Ionicons name="trending-up" size={14} color="#000" />
                <Text style={styles.historyConfidenceText}>{item.confidence}% accuracy</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Disclaimer */}
      <View style={styles.section}>
        <View style={styles.disclaimerCard}>
          <Ionicons name="information-circle" size={20} color="#000" />
          <Text style={styles.disclaimerText}>
            Voice analysis is for informational purposes only. Results are based on AI analysis 
            and should not replace professional medical consultation.
          </Text>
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
    paddingTop: 12,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderColor: '#e6e6e6',
  },
  headerContent: {
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginTop: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#000',
    opacity: 0.7,
    marginTop: 5,
    textAlign: 'center',
  },
  section: {
    marginHorizontal: 20,
    marginVertical: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#2c3e50',
    marginBottom: 15,
  },
  recordingContainer: {
    alignItems: 'center',
    paddingVertical: 30,
  },
  waveContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 60,
    marginBottom: 20,
  },
  wave: {
    width: 4,
    height: 40,
    backgroundColor: '#000',
    marginHorizontal: 2,
    borderRadius: 2,
  },
  recordButton: {
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 40,
  },
  recordButtonGradient: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  recordingStatus: {
    fontSize: 16,
    color: '#000',
    marginTop: 20,
    textAlign: 'center',
    fontWeight: '500',
  },
  analysisTypes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  analysisTypeCard: {
    width: (width - 60) / 2,
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 15,
    marginBottom: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  analysisTypeIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    backgroundColor: '#fff',
  },
  analysisTypeText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000',
    textAlign: 'center',
  },
  resultContainer: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 10,
  },
  resultCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 15,
    padding: 15,
  },
  resultType: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  resultTypeText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  confidenceIndicator: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    backgroundColor: '#fff',
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#000',
  },
  resultText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  resultDetails: {
    fontSize: 14,
    color: '#000',
    lineHeight: 20,
    marginBottom: 15,
  },
  severityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  severityLabel: {
    fontSize: 14,
    color: '#000',
    marginRight: 10,
  },
  severityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    backgroundColor: '#fff',
  },
  severityText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#000',
  },
  recommendationsContainer: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 12,
    padding: 15,
  },
  recommendationsTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 10,
  },
  recommendationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  recommendationText: {
    fontSize: 14,
    color: '#000',
    marginLeft: 10,
    flex: 1,
  },
  historyItem: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  historyType: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  historyTime: {
    fontSize: 12,
    color: '#000',
  },
  historyResult: {
    fontSize: 14,
    color: '#000',
    marginBottom: 5,
  },
  historyConfidence: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyConfidenceText: {
    fontSize: 12,
    color: '#000',
    marginLeft: 5,
  },
  disclaimerCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 15,
    padding: 15,
    alignItems: 'flex-start',
  },
  disclaimerText: {
    fontSize: 14,
    color: '#000',
    marginLeft: 10,
    flex: 1,
    lineHeight: 20,
  },
});
