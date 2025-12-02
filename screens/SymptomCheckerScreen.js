import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Dimensions, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export default function SymptomCheckerScreen() {
  const [symptoms, setSymptoms] = useState([]);
  const [currentSymptom, setCurrentSymptom] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [loading, setLoading] = useState(false);
  const [severity, setSeverity] = useState('mild');

  const commonSymptoms = [
    { name: 'Fever', icon: 'thermometer' },
    { name: 'Headache', icon: 'head-outline' },
    { name: 'Cough', icon: 'medical-outline' },
    { name: 'Nausea', icon: 'sad-outline' },
    { name: 'Fatigue', icon: 'battery-dead-outline' },
    { name: 'Stomach Pain', icon: 'body-outline' }
  ];

  const addSymptom = () => {
    if (currentSymptom.trim() && !symptoms.includes(currentSymptom.trim())) {
      setSymptoms([...symptoms, currentSymptom.trim()]);
      setCurrentSymptom('');
    }
  };

  const addCommonSymptom = (symptom) => {
    if (!symptoms.includes(symptom)) {
      setSymptoms([...symptoms, symptom]);
    }
  };

  const removeSymptom = (index) => {
    const newSymptoms = symptoms.filter((_, i) => i !== index);
    setSymptoms(newSymptoms);
  };

  const analyzeSymptoms = async () => {
    if (symptoms.length === 0) {
      Alert.alert('No Symptoms', 'Please add at least one symptom to analyze.');
      return;
    }
    
    setLoading(true);
    
    setTimeout(() => {
      const symptomList = symptoms.join(', ').toLowerCase();
      let analysis = '';
      let riskLevel = 'Low';
      let recommendations = [];
      
      if (symptomList.includes('fever') && symptomList.includes('cough')) {
        analysis = '🦠 **Respiratory Infection Symptoms Detected**\n\nBased on fever and cough combination, possible conditions:\n• Common cold or flu\n• Respiratory tract infection\n• COVID-19 (testing recommended)\n• Bronchitis';
        riskLevel = 'Moderate';
        recommendations = [
          'Rest and isolate',
          'Monitor temperature regularly',
          'Stay hydrated',
          'Consider COVID-19 testing',
          'Seek medical care if breathing difficulties'
        ];
      } else if (symptomList.includes('headache') && (symptomList.includes('nausea') || symptomList.includes('fever'))) {
        analysis = '🧠 **Neurological Symptoms Pattern**\n\nHeadache with associated symptoms may indicate:\n• Migraine attack\n• Tension headache\n• Viral infection\n• Dehydration\n• Stress response';
        riskLevel = 'Low to Moderate';
        recommendations = [
          'Rest in dark, quiet environment',
          'Apply cold/warm compress',
          'Stay hydrated',
          'Avoid screen time',
          'Monitor for vision changes'
        ];
      } else if (symptomList.includes('stomach') || symptomList.includes('nausea')) {
        analysis = '🤢 **Gastrointestinal Symptoms**\n\nStomach-related symptoms suggest:\n• Gastroenteritis\n• Food intolerance\n• Digestive upset\n• Stress-related symptoms\n• Medication side effects';
        riskLevel = 'Low';
        recommendations = [
          'Follow BRAT diet (Banana, Rice, Applesauce, Toast)',
          'Stay hydrated with clear fluids',
          'Avoid dairy and fatty foods',
          'Rest and avoid stress',
          'Small, frequent meals'
        ];
      } else if (symptomList.includes('fatigue') || symptomList.includes('tired')) {
        analysis = '😴 **Energy & Fatigue Assessment**\n\nPersistent fatigue may be related to:\n• Sleep disorders\n• Nutritional deficiencies\n• Stress and anxiety\n• Underlying medical conditions\n• Lifestyle factors';
        riskLevel = 'Low';
        recommendations = [
          'Ensure adequate sleep (7-9 hours)',
          'Balanced nutrition',
          'Regular light exercise',
          'Stress management',
          'Consider vitamin levels check'
        ];
      } else {
        analysis = '📋 **General Health Assessment**\n\nBased on your reported symptoms, here are general observations and recommendations for your wellbeing.';
        riskLevel = 'Low';
        recommendations = [
          'Monitor symptoms progression',
          'Maintain good hydration',
          'Get adequate rest',
          'Consider lifestyle factors',
          'Track symptom patterns'
        ];
      }
      
      setDiagnosis({ analysis, riskLevel, recommendations });
      setLoading(false);
    }, 2000);
  };

  return (
    <SafeAreaView style={styles.container}>
    <ScrollView showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Ionicons name="medical-outline" size={32} color="#000" />
          <Text style={styles.title}>AI Symptom Checker</Text>
          <Text style={styles.subtitle}>Intelligent health analysis & guidance</Text>
        </View>
      </View>

      {/* Quick Symptom Selection */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Select Common Symptoms</Text>
        <View style={styles.quickSymptoms}>
          {commonSymptoms.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.quickSymptomCard}
              onPress={() => addCommonSymptom(item.name)}
            >
              <View style={styles.quickSymptomIcon}>
                <Ionicons name={item.icon} size={20} color="#000" />
              </View>
              <Text style={styles.quickSymptomText}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Custom Symptom Input */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Describe Additional Symptoms</Text>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={currentSymptom}
            onChangeText={setCurrentSymptom}
            placeholder="Describe your symptom in detail..."
            placeholderTextColor="#999"
            multiline={true}
          />
          <TouchableOpacity 
            style={styles.addButton} 
            onPress={addSymptom}
            disabled={!currentSymptom.trim()}
          >
            <View style={styles.addButtonGradient}>
              <Ionicons name="add" size={20} color="#000" />
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Selected Symptoms */}
      {symptoms.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Symptoms ({symptoms.length})</Text>
          <View style={styles.symptomsContainer}>
            {symptoms.map((symptom, index) => (
              <View key={index} style={styles.symptomChip}>
                <Text style={styles.symptomText}>{symptom}</Text>
                <TouchableOpacity 
                  onPress={() => removeSymptom(index)}
                  style={styles.removeButton}
                >
                  <Ionicons name="close" size={16} color="#000" />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Severity Selection */}
          {symptoms.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Symptom Severity</Text>
              <View style={styles.severityContainer}>
                {['mild', 'moderate', 'severe'].map((level) => (
                  <TouchableOpacity
                    key={level}
                    style={[
                      styles.severityButton,
                      severity === level && styles.severityButtonActive
                    ]}
                    onPress={() => setSeverity(level)}
                  >
                    <Text style={[
                      styles.severityText,
                      severity === level && styles.severityTextActive
                    ]}>
                      {level.charAt(0).toUpperCase() + level.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

      {/* Analyze Button */}
      {symptoms.length > 0 && (
        <View style={styles.section}>
          <TouchableOpacity 
            style={styles.analyzeButton} 
            onPress={analyzeSymptoms}
            disabled={loading}
          >
            <View style={styles.analyzeButtonGradient}>
              {loading ? (
                <ActivityIndicator color="#000" size="small" />
              ) : (
                <>
                  <Ionicons name="analytics" size={24} color="#000" />
                  <Text style={styles.analyzeButtonText}>Analyze Symptoms</Text>
                </>
              )}
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Diagnosis Results */}
      {diagnosis && (
        <View style={styles.section}>
          <View style={styles.diagnosisContainer}>
            <View style={styles.diagnosisHeader}>
              <Ionicons name="document-text" size={24} color="#000" />
              <Text style={styles.diagnosisTitle}>Health Analysis Results</Text>
            </View>
            
            <View style={styles.riskLevelCard}>
              <View style={styles.riskIndicator}>
                <Text style={styles.riskText}>{diagnosis.riskLevel} Risk</Text>
              </View>
            </View>

            <View style={styles.analysisCard}>
              <Text style={styles.analysisText}>{diagnosis.analysis}</Text>
            </View>

            {diagnosis.recommendations && (
              <View style={styles.recommendationsCard}>
                <Text style={styles.recommendationsTitle}>Recommendations</Text>
                {diagnosis.recommendations.map((rec, index) => (
                  <View key={index} style={styles.recommendationItem}>
                    <Ionicons name="checkmark" size={16} color="#000" />
                    <Text style={styles.recommendationText}>{rec}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.disclaimerCard}>
              <Ionicons name="warning" size={20} color="#000" />
              <Text style={styles.disclaimerText}>
                This is an AI-powered assessment for informational purposes only. 
                Always consult healthcare professionals for medical diagnosis and treatment.
              </Text>
            </View>
          </View>
        </View>
      )}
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
    color: '#000',
    marginBottom: 15,
  },
  quickSymptoms: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickSymptomCard: {
    width: (width - 60) / 2,
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 15,
    marginBottom: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  quickSymptomIcon: {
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
  quickSymptomText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#000',
    textAlign: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 15,
    fontSize: 16,
    color: '#000',
    minHeight: 50,
    maxHeight: 100,
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  addButton: {
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 25,
  },
  addButtonGradient: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  symptomsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  symptomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginRight: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  symptomText: {
    fontSize: 14,
    color: '#000',
    marginRight: 8,
  },
  removeButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  severityContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  severityButton: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 15,
    paddingVertical: 12,
    marginHorizontal: 5,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  severityButtonActive: {
    backgroundColor: '#000',
  },
  severityText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
  },
  severityTextActive: {
    color: '#fff',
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
  analyzeButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 10,
  },
  diagnosisContainer: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  diagnosisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  diagnosisTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 10,
  },
  riskLevelCard: {
    alignItems: 'center',
    marginBottom: 20,
  },
  riskIndicator: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    backgroundColor: '#fff',
  },
  riskText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
  },
  analysisCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  analysisText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#000',
  },
  recommendationsCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  recommendationsTitle: {
    fontSize: 18,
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
    fontSize: 15,
    color: '#000',
    marginLeft: 10,
    flex: 1,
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