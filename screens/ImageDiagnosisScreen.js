import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet, ScrollView, Dimensions, ActivityIndicator, Alert, Share } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import { SafeAreaView } from 'react-native-safe-area-context';
import Markdown from 'react-native-markdown-display';
import { analyzeImageHealth, isOpenAIConfigured } from '../services/OpenAIService';
import * as Clipboard from 'expo-clipboard';
import { loadVisionHistory, addVisionHistoryItem, clearVisionHistory } from '../services/Storage';

const { width } = Dimensions.get('window');

export default function ImageDiagnosisScreen() {
  const [image, setImage] = useState(null);
  const [result, setResult] = useState(null);
  const [visionText, setVisionText] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [autoDetect, setAutoDetect] = useState(null); // {region, primaryCategory, confidence}
  const [selectedCategory, setSelectedCategory] = useState(null); // allow manual override
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [errorText, setErrorText] = useState(null);

  useEffect(() => {
    (async () => {
      const saved = await loadVisionHistory();
      if (Array.isArray(saved)) setAnalysisHistory(saved);
    })();
  }, []);

  const diagnosisTypes = [
    { type: 'Skin Conditions', icon: 'body-outline', description: 'Rashes, moles, lesions' },
    { type: 'Eye Conditions', icon: 'eye-outline', description: 'Redness, infections' },
    { type: 'Wound Assessment', icon: 'medical-outline', description: 'Cuts, bruises, healing' },
    { type: 'General Symptoms', icon: 'camera-outline', description: 'Visual symptoms' }
  ];

  const pickImageFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'We need camera roll permissions to select images.');
      return;
    }

    const libraryResult = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      quality: 0.8,
    });

    if (libraryResult.assets && libraryResult.assets.length > 0) {
      setImage(libraryResult.assets[0].uri);
      setResult(null);
      setVisionText(null);
      setAutoDetect(null);
      setSelectedCategory(null);
      setErrorText(null);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'We need camera permissions to take photos.');
      return;
    }

    let result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (result.assets && result.assets.length > 0) {
      setImage(result.assets[0].uri);
      setResult(null);
      setVisionText(null);
      setAutoDetect(null);
      setSelectedCategory(null);
      setErrorText(null);
    }
  };

  const analyzeImage = async () => {
    if (!image) {
      Alert.alert('No Image', 'Please select or take a photo first.');
      return;
    }

    setAnalyzing(true);
    setErrorText(null);
    const simulateLocal = () => {
      const analyses = [
        {
          type: 'Skin Analysis',
          finding: 'Normal skin appearance',
          confidence: 89,
          details: 'No visible abnormalities detected. Skin appears healthy with normal pigmentation and texture.',
          severity: 'Normal',
          recommendations: ['Continue current skincare routine', 'Use sunscreen daily', 'Stay hydrated', 'Monitor for changes'],
          followUp: 'No immediate action needed'
        },
        {
          type: 'Dermatological Assessment',
          finding: 'Minor skin irritation detected',
          confidence: 76,
          details: 'Mild redness or irritation visible. Could be due to allergic reaction, dryness, or minor inflammation.',
          severity: 'Mild',
          recommendations: ['Apply gentle moisturizer', 'Avoid harsh chemicals', 'Use fragrance-free products', 'Monitor for 24-48 hours'],
          followUp: 'Consult dermatologist if symptoms persist'
        },
        {
          type: 'Wound Assessment',
          finding: 'Healing wound observed',
          confidence: 82,
          details: 'Wound appears to be healing normally with no signs of infection. Proper care should continue.',
          severity: 'Mild',
          recommendations: ['Keep wound clean and dry', 'Change dressing regularly', 'Avoid picking or scratching', 'Monitor for infection signs'],
          followUp: 'Seek medical care if redness, swelling, or pus develops'
        },
        {
          type: 'Eye Condition Check',
          finding: 'Possible conjunctivitis',
          confidence: 71,
          details: 'Redness and possible inflammation detected in eye area. May indicate conjunctivitis or allergic reaction.',
          severity: 'Moderate',
          recommendations: ['Apply warm compress', 'Avoid touching eyes', 'Use artificial tears', 'Practice good hygiene'],
          followUp: 'See healthcare provider if symptoms worsen or persist beyond 2-3 days'
        }
      ];
      
      const randomAnalysis = analyses[Math.floor(Math.random() * analyses.length)];
      setVisionText(null);
      setResult(randomAnalysis);
      setAnalysisHistory(prev => [randomAnalysis, ...prev.slice(0, 9)]);
      addVisionHistoryItem({
        type: randomAnalysis.type,
        finding: randomAnalysis.finding,
        confidence: randomAnalysis.confidence,
        severity: randomAnalysis.severity,
        at: Date.now(),
      }).then(setAnalysisHistory);
      setAnalyzing(false);
    };

    // If OpenAI vision is configured, use it; otherwise simulate
    if (isOpenAIConfigured()) {
      try {
        // Helper: robust base64 read for file:// and content:// URIs
        const toBase64 = async (uri) => {
          const lower = String(uri).toLowerCase();
          const ext = lower.endsWith('.png') ? '.png' : lower.endsWith('.heic') ? '.heic' : '.jpg';
          const mimeType = ext === '.png' ? 'image/png' : ext === '.heic' ? 'image/heic' : 'image/jpeg';
          let readUri = uri;
          if (uri.startsWith('content://')) {
            // Copy content URI to cache as a temporary file, then read
            const tempPath = `${FileSystem.cacheDirectory}image-analysis${ext}`;
            try {
              await FileSystem.copyAsync({ from: uri, to: tempPath });
              readUri = tempPath;
            } catch (_) {
              // Fall back to original URI; read may still succeed on some devices
              readUri = uri;
            }
          }
          const base64 = await FileSystem.readAsStringAsync(readUri, { encoding: 'base64' });
          return { base64, mimeType };
        };

        const { base64, mimeType } = await toBase64(image);
        const category = selectedCategory || 'General Symptoms';
        const categoryPrompt = {
          'Eye Conditions': 'Focus on ocular structures (sclera, iris, eyelids).',
          'Skin Conditions': 'Assess skin surface: rashes, moles, lesions, color, texture, symmetry, borders.',
          'Wound Assessment': 'Assess wound edges, exudate, color, surrounding skin, signs of infection, healing stage.',
          'General Symptoms': 'General visual health observations and safety advice.',
        }[category];
        const responseText = await analyzeImageHealth(
          { base64, mimeType },
          `Category: ${category}. ${categoryPrompt}\nProvide:\n1. Observations\n2. Possible causes\n3. Risk level\n4. Recommendations\n5. Red flags`
        );
        setResult(null);
        setVisionText(responseText);
        const item = { type: 'AI Vision', finding: 'See AI observations', confidence: 80, severity: 'Varies', at: Date.now() };
        setAnalysisHistory(prev => [item, ...prev.slice(0, 9)]);
        addVisionHistoryItem(item).then(setAnalysisHistory);
      } catch (e) {
        // Do NOT fake results when online is configured; show the error instead
        const reason = e?.message || 'Unknown error';
        const extra = e?.details ? `\n${String(e.details).slice(0, 200)}` : '';
        setErrorText(`Online analysis failed: ${reason}${extra}`);
        setResult(null);
        setVisionText(null);
      } finally {
        setAnalyzing(false);
      }
    } else {
      // Not configured — simulate
      setTimeout(simulateLocal, 1500);
    }
  };

  const copyResult = async () => {
    const text = visionText || (result ? `${result.type}\n${result.finding}\n${result.details || ''}` : '');
    if (text) await Clipboard.setStringAsync(text);
  };

  const shareResult = async () => {
    try {
      const text = visionText || (result ? `${result.type}\n${result.finding}\n${result.details || ''}` : '');
      if (text) await Share.share({ message: text });
    } catch (e) {}
  };

  const clearHistory = async () => {
    await clearVisionHistory();
    setAnalysisHistory([]);
  };

  return (
    <SafeAreaView style={styles.container}>
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Ionicons name="camera-outline" size={32} color="#000" />
          <Text style={styles.title}>AI Image Diagnosis</Text>
          <Text style={styles.subtitle}>Smart visual health assessment</Text>
          <View style={styles.statusRow}>
            <View style={styles.statusPillPlain}>
              <View style={styles.statusDotPlain} />
              <Text style={styles.statusPillPlainText}>{isOpenAIConfigured() ? 'Online • ChatGPT' : 'Offline • Demo'}</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={copyResult} style={styles.headerIconBtnPlain}>
              <Ionicons name="copy" size={18} color="#000" />
            </TouchableOpacity>
            <TouchableOpacity onPress={shareResult} style={styles.headerIconBtnPlain}>
              <Ionicons name="share-social" size={18} color="#000" />
            </TouchableOpacity>
            <TouchableOpacity onPress={clearHistory} style={styles.headerIconBtnPlain}>
              <Ionicons name="trash" size={18} color="#000" />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Image Capture Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Capture or Select Image</Text>
        <View style={styles.captureButtons}>
          <TouchableOpacity style={styles.captureButton} onPress={takePhoto}>
            <View style={styles.captureButtonGradient}>
              <Ionicons name="camera" size={24} color="#000" />
              <Text style={styles.captureButtonTextPlain}>Take Photo</Text>
            </View>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.captureButton} onPress={pickImageFromGallery}>
            <View style={styles.captureButtonGradient}>
              <Ionicons name="images" size={24} color="#000" />
              <Text style={styles.captureButtonTextPlain}>From Gallery</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Diagnosis Capabilities */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>What We Can Analyze</Text>
        <View style={styles.diagnosisTypes}>
          {diagnosisTypes.map((item, index) => (
            <View key={index} style={styles.diagnosisTypeCard}>
              <View style={styles.diagnosisTypeIcon}>
                <Ionicons name={item.icon} size={20} color="#000" />
              </View>
              <Text style={styles.diagnosisTypeTitle}>{item.type}</Text>
              <Text style={styles.diagnosisTypeDesc}>{item.description}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Selected Image */}
      {image && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Selected Image</Text>
          <View style={styles.imageContainer}>
            <Image source={{ uri: image }} style={styles.selectedImage} />
            <TouchableOpacity 
              style={styles.removeImageButton}
              onPress={() => {setImage(null); setResult(null);}}
            >
              <Ionicons name="close" size={24} color="#000" />
            </TouchableOpacity>
          </View>

          {/* Auto-detected category & manual override */}
          {isOpenAIConfigured() && (
            <View style={styles.detectRow}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {diagnosisTypes.map((d) => (
                  <TouchableOpacity
                    key={d.type}
                    onPress={() => setSelectedCategory(d.type)}
                    style={[styles.categoryChip, selectedCategory === d.type && styles.categoryChipActive]}
                  >
                    <Text style={[styles.categoryChipText, selectedCategory === d.type && styles.categoryChipTextActive]}>{d.type}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          
          <TouchableOpacity 
            style={styles.analyzeButton} 
            onPress={analyzeImage}
            disabled={analyzing}
          >
            <View style={styles.analyzeButtonGradient}>
              {analyzing ? (
                <>
                  <ActivityIndicator color="#000" size="small" />
                  <Text style={styles.analyzeButtonTextPlain}>Analyzing...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="scan" size={24} color="#000" />
                  <Text style={styles.analyzeButtonTextPlain}>Analyze Image</Text>
                </>
              )}
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Error Banner for online failures */}
      {errorText && (
        <View style={styles.section}>
          <View style={styles.errorCard}>
            <Ionicons name="warning" size={18} color="#000" />
            <Text style={styles.errorText}>{errorText}</Text>
          </View>
        </View>
      )}

      {/* Analysis Results (local structured demo) */}
      {result && (
        <View style={styles.section}>
          <View style={styles.resultContainer}>
            <View style={styles.resultHeader}>
              <Ionicons name="document-text" size={24} color="#000" />
              <Text style={styles.resultTitle}>Analysis Results</Text>
            </View>

            <View style={styles.resultCard}>
              <View style={styles.resultType}>
                <Text style={styles.resultTypeText}>{result.type}</Text>
                <View style={styles.confidenceIndicator}>
                  <Text style={styles.confidenceText}>{result.confidence}% confidence</Text>
                </View>
              </View>

              <Text style={styles.findingText}>{result.finding}</Text>
              <Text style={styles.detailsText}>{result.details}</Text>

              <View style={styles.severityContainer}>
                <Text style={styles.severityLabel}>Severity:</Text>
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

              <View style={styles.followUpContainer}>
                <Ionicons name="time" size={16} color="#000" />
                <Text style={styles.followUpText}>{result.followUp}</Text>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* Gemini Vision Results (markdown) */}
      {visionText && (
        <View style={styles.section}>
          <View style={styles.resultContainer}>
            <View style={styles.resultHeader}>
              <Ionicons name="sparkles" size={24} color="#000" />
              <Text style={styles.resultTitle}>AI Vision Observations</Text>
            </View>
            <View style={styles.resultCard}>
              <Markdown style={markdownStyles}>{visionText}</Markdown>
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
                  {index === 0 ? 'Just now' : `${index * 10} min ago`}
                </Text>
              </View>
              <Text style={styles.historyFinding}>{item.finding}</Text>
              <View style={styles.historyFooter}>
                <View style={styles.historyConfidence}>
                  <Ionicons name="trending-up" size={14} color="#000" />
                  <Text style={styles.historyConfidenceText}>{item.confidence}% accuracy</Text>
                </View>
                <Text style={styles.historySeverityPlain}>{item.severity}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Disclaimer */}
      <View style={styles.section}>
        <View style={styles.disclaimerCard}>
          <Ionicons name="warning" size={20} color="#000" />
          <Text style={styles.disclaimerText}>
            AI image analysis is for informational purposes only and should not replace 
            professional medical diagnosis. Always consult healthcare providers for accurate diagnosis and treatment.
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  statusPillPlain: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    backgroundColor: '#fff',
  },
  statusDotPlain: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
    backgroundColor: '#000',
  },
  statusPillPlainText: {
    color: '#000',
    fontWeight: '600',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  statusPillText: {
    color: '#000',
    fontWeight: '600',
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginHorizontal: 6,
  },
  headerIconBtnPlain: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    marginHorizontal: 6,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    padding: 12,
    borderRadius: 12,
  },
  errorText: {
    color: '#000',
    marginLeft: 10,
    flex: 1,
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
  captureButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  captureButton: {
    flex: 1,
    marginHorizontal: 5,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 15,
  },
  captureButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 15,
    backgroundColor: '#fff',
    gap: 6,
  },
  captureButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 8,
  },
  captureButtonTextPlain: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  diagnosisTypes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  diagnosisTypeCard: {
    width: (width - 60) / 2,
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 15,
    marginBottom: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  diagnosisTypeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    backgroundColor: '#fff',
  },
  diagnosisTypeTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    textAlign: 'center',
    marginBottom: 4,
  },
  diagnosisTypeDesc: {
    fontSize: 12,
    color: '#000',
    textAlign: 'center',
  },
  imageContainer: {
    position: 'relative',
    alignItems: 'center',
    marginBottom: 20,
  },
  selectedImage: {
    width: width - 40,
    height: (width - 40) * 0.75,
    borderRadius: 15,
    resizeMode: 'cover',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  removeImageButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 2,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  analyzeButton: {
    borderRadius: 15,
  },
  analyzeButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 15,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  detectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  detectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  detectText: {
    color: '#000',
    marginLeft: 6,
    fontWeight: '600',
  },
  categoryChip: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  categoryChipActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },
  categoryChipText: {
    color: '#000',
    fontWeight: '600',
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  analyzeButtonTextPlain: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 10,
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
    fontSize: 16,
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
  findingText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  detailsText: {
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
    marginBottom: 15,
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
  followUpContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  followUpText: {
    fontSize: 14,
    color: '#000',
    marginLeft: 8,
    flex: 1,
    fontWeight: '500',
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
  historyFinding: {
    fontSize: 14,
    color: '#000',
    marginBottom: 8,
  },
  historyFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  historySeverityPlain: {
    fontSize: 12,
    color: '#000',
    fontWeight: '500',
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

const markdownStyles = {
  body: { color: '#000', fontSize: 16, lineHeight: 22 },
  strong: { color: '#000' },
  bullet_list: { marginVertical: 6 },
  list_item: { marginVertical: 2 },
  heading1: { fontSize: 20, marginBottom: 8, color: '#000' },
  heading2: { fontSize: 18, marginBottom: 6, color: '#000' },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: '#e6e6e6',
    paddingLeft: 8,
    color: '#000',
  },
  link: { color: '#000' },
};
