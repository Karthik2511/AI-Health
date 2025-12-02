import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, Dimensions, Animated, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Markdown from 'react-native-markdown-display';
import { generateChatCompletion, isOpenAIConfigured, getAIStatusLabel } from '../services/OpenAIService';
import * as Clipboard from 'expo-clipboard';
import { loadChatHistory, saveChatHistory, clearChatHistory } from '../services/Storage';

const { width } = Dimensions.get('window');

export default function ChatAssistantScreen() {
  const [messages, setMessages] = useState([
    { 
      sender: 'bot', 
      text: 'Hello! I\'m your AI Health Assistant. How can I help you today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollViewRef = useRef();
  const typingAnimation = useRef(new Animated.Value(0)).current;
  const usesOpenAI = isOpenAIConfigured();

  useEffect(() => {
    // Load persisted chat on first mount
    (async () => {
      const persisted = await loadChatHistory();
      if (persisted && Array.isArray(persisted) && persisted.length > 0) {
        setMessages(persisted);
      }
    })();
  }, []);

  useEffect(() => {
    if (isTyping) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(typingAnimation, { duration: 400, toValue: 1, useNativeDriver: true }),
          Animated.timing(typingAnimation, { duration: 400, toValue: 0, useNativeDriver: true }),
        ])
      ).start();
    } else {
      typingAnimation.setValue(0);
    }
  }, [isTyping]);

  // Persist messages whenever they change
  useEffect(() => {
    saveChatHistory(messages);
  }, [messages]);

  const getAIResponse = (userMessage) => {
    const msg = userMessage.trim();
    const lower = msg.toLowerCase();

    // Lightweight intent extraction
    const intents = [
      { key: 'fever', match: /fever|temperature|hot/i },
      { key: 'headache', match: /headache|migraine|head pain/i },
      { key: 'cough', match: /cough|throat|sputum/i },
      { key: 'digestive', match: /stomach|nausea|vomit|diarrhea|abdomen/i },
      { key: 'sleep', match: /sleep|insomnia|tired|fatigue/i },
      { key: 'stress', match: /stress|anxiety|panic|worry/i },
    ];
    const intent = intents.find(i => i.match.test(msg))?.key || 'general';

    const sections = {
      fever: {
        title: 'Fever Management', tips: [
          'Hydrate with water/electrolytes',
          'Rest in a cool environment',
          'Monitor temperature regularly',
          'Consider fever reducers as needed',
        ],
        redFlags: [
          'Temp > 103°F (39.4°C)',
          'Fever > 3 days',
          'Severe symptoms (confusion, breathing trouble)',
        ],
        confidence: 85,
      },
      headache: {
        title: 'Headache Relief', tips: [
          'Rest in a quiet, dark room',
          'Cold or warm compress',
          'Hydrate; limit screen time',
          'Gentle neck/shoulder stretches',
        ],
        redFlags: [
          'Sudden “worst” headache',
          'Vision changes or fever',
          'Persistent > several days',
        ],
        confidence: 80,
      },
      cough: {
        title: 'Cough Care', tips: [
          'Warm liquids; honey for throat',
          'Humidify air; avoid smoke/irritants',
          'Rest your voice',
        ],
        redFlags: [
          'Cough > 2 weeks',
          'Blood in sputum',
          'High fever or breathing difficulty',
        ],
        confidence: 82,
      },
      digestive: {
        title: 'Digestive Support', tips: [
          'BRAT diet (banana, rice, applesauce, toast)',
          'Small sips; hydrate frequently',
          'Rest; try ginger/peppermint tea',
        ],
        redFlags: [
          'Severe abdominal pain',
          'Persistent vomiting',
          'Signs of dehydration',
        ],
        confidence: 78,
      },
      sleep: {
        title: 'Sleep Optimization', tips: [
          'Consistent sleep schedule',
          'Relaxing bedtime routine',
          'No caffeine within 6 hours of bed',
          'Dark, cool room; limit screens',
        ],
        redFlags: [
          'Persistent insomnia with daytime impairment',
        ],
        confidence: 88,
      },
      stress: {
        title: 'Stress & Anxiety Care', tips: [
          'Deep breathing and mindfulness',
          'Regular physical activity',
          'Talk to supportive friends/family',
          'Structured daily routines',
        ],
        redFlags: [
          'Thoughts of self-harm — seek immediate help',
        ],
        confidence: 85,
      },
      general: {
        title: 'General Health Guidance', tips: [
          'Describe symptoms, onset, and triggers',
          'Track severity and timing',
          'Hydration, rest, and balanced diet',
          'Consider when to seek care if worsening',
        ],
        redFlags: [
          'Severe, sudden, or worsening symptoms',
        ],
        confidence: 72,
      },
    }[intent];

    const response = `🩺 **${sections.title}**\n\n**Your message:** ${msg}\n\n**Helpful steps:**\n${sections.tips.map(t => `• ${t}`).join('\n')}\n\n**When to seek care:**\n${sections.redFlags.map(r => `• ${r}`).join('\n')}\n\nThis guidance is informational; consult healthcare professionals for diagnosis.`;
    return { text: response, confidence: sections.confidence };
  };

  const sendMessage = async () => {
    if (!input.trim()) return;
    
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMessage = { 
      sender: 'user', 
      text: input.trim(),
      timestamp
    };
    
  setMessages(prev => [...prev, userMessage]);
    const userInput = input;
    setInput('');
    setIsTyping(true);

    // If OpenAI is configured, use it; otherwise fall back to the offline helper
    if (usesOpenAI) {
      try {
        const history = [...messages, userMessage];
        const text = await generateChatCompletion(history, userInput, {
          temperature: 0.25,
          maxTokens: 640,
        });
        const botMessage = {
          sender: 'bot',
          text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, botMessage]);
      } catch (err) {
        // Fallback to local response on any error
        const aiResponse = getAIResponse(userInput);
        const botMessage = {
          sender: 'bot',
          text: aiResponse.text + '\n\n(Online service unavailable — showing local guidance)',
          confidence: aiResponse.confidence,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, botMessage]);
      } finally {
        setIsTyping(false);
      }
    } else {
      // Simulate AI thinking time for offline helper
      setTimeout(() => {
        const aiResponse = getAIResponse(userInput);
        const botMessage = { 
          sender: 'bot', 
          text: aiResponse.text,
          confidence: aiResponse.confidence,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setMessages(prev => [...prev, botMessage]);
        setIsTyping(false);
      }, 1500);
    }
  };

  const sendQuickResponse = (text) => {
    setInput(text);
  };

  const quickResponses = [
    "I have a headache",
    "Feeling tired",
    "Stomach pain",
    "Can't sleep",
    "Fever symptoms"
  ];

  const copyLastResponse = async () => {
    const lastBot = [...messages].reverse().find(m => m.sender === 'bot');
    if (lastBot?.text) {
      await Clipboard.setStringAsync(lastBot.text);
    }
  };

  const shareConversation = async () => {
    try {
      const text = messages.map(m => `${m.sender === 'user' ? 'You' : 'AI'}: ${m.text}`).join('\n\n');
      await Share.share({ message: text });
    } catch (e) {}
  };

  const clearConversation = async () => {
    await clearChatHistory();
    setMessages([
      { sender: 'bot', text: 'Chat cleared. How can I help you now?', timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.avatarContainerPlain}>
            <Ionicons name="chatbubble-ellipses" size={20} color="#000" />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.headerTitlePlain}>AI Health Assistant</Text>
            <Text style={styles.headerSubtitlePlain}>Your personal health companion</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={copyLastResponse} style={styles.headerIconBtnPlain}>
              <Ionicons name="copy" size={16} color="#000" />
            </TouchableOpacity>
            <TouchableOpacity onPress={shareConversation} style={styles.headerIconBtnPlain}>
              <Ionicons name="share-social" size={16} color="#000" />
            </TouchableOpacity>
            <TouchableOpacity onPress={clearConversation} style={styles.headerIconBtnPlain}>
              <Ionicons name="trash" size={16} color="#000" />
            </TouchableOpacity>
            <View style={styles.statusIndicatorPlain}>
              <View style={styles.onlineStatusPlain} />
              <Text style={styles.statusTextPlain}>{getAIStatusLabel()}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Messages */}
      <ScrollView 
        ref={scrollViewRef}
        style={styles.messagesContainer}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 12 }}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((msg, idx) => (
          <View key={idx} style={[
            styles.messageWrapper,
            msg.sender === 'user' ? styles.userMessageWrapper : styles.botMessageWrapper
          ]}>
            {msg.sender === 'bot' && (
              <View style={styles.botAvatar}>
                <Ionicons name="medical" size={16} color="#000" />
              </View>
            )}
            
            <View style={[
              styles.messageBubble,
              msg.sender === 'user' ? styles.userMessage : styles.botMessage
            ]}>
              {msg.sender === 'bot' ? (
                <Markdown style={markdownStyles}>{msg.text}</Markdown>
              ) : (
                <Text style={[styles.messageText, styles.userMessageText]}>
                  {msg.text}
                </Text>
              )}
              
              {msg.confidence && (
                <View style={styles.confidenceContainer}>
                  <Text style={styles.confidenceText}>
                    Confidence: {msg.confidence}%
                  </Text>
                </View>
              )}
              
              <Text style={[
                styles.timestamp,
                msg.sender === 'user' ? styles.userTimestamp : styles.botTimestamp
              ]}>
                {msg.timestamp}
              </Text>
            </View>
          </View>
        ))}

        {/* Typing Indicator */}
        {isTyping && (
          <View style={styles.messageWrapper}>
            <View style={styles.botAvatar}>
              <Ionicons name="medical" size={16} color="#667eea" />
            </View>
            <View style={[styles.messageBubble, styles.botMessage]}>
              <View style={styles.typingIndicator}>
                <Text style={styles.typingText}>AI is thinking</Text>
                <View style={styles.typingDots}>
                  {[0, 1, 2].map((i) => (
                    <Animated.View
                      key={i}
                      style={[
                        styles.dot,
                        {
                          opacity: typingAnimation.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.3, 1],
                          }),
                          transform: [{
                            translateY: typingAnimation.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, -3],
                            })
                          }]
                        }
                      ]}
                    />
                  ))}
                </View>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Footer: Quick Responses + Input Area */}
      <View style={styles.footerContainer}>
        <ScrollView 
          horizontal 
          style={styles.quickResponseContainer}
          contentContainerStyle={styles.quickResponseContent}
          showsHorizontalScrollIndicator={false}
        >
          {quickResponses.map((response, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.quickResponseButton}
              onPress={() => sendQuickResponse(response)}
            >
              <Text style={styles.quickResponseText}>{response}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.inputContainer}>
        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.textInput}
            placeholder="Type your health question..."
            placeholderTextColor="#999"
            value={input}
            onChangeText={setInput}
            multiline={true}
            onSubmitEditing={sendMessage}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              !input.trim() && styles.sendButtonDisabled
            ]}
            onPress={sendMessage}
            disabled={!input.trim()}
          >
            <Ionicons 
              name="send" 
              size={18} 
              color={input.trim() ? "#fff" : "#999"} 
            />
          </TouchableOpacity>
        </View>
        </View>
      </View>
    </KeyboardAvoidingView>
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
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarContainerPlain: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerTitlePlain: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#e8eaf6',
    marginTop: 2,
  },
  headerSubtitlePlain: {
    fontSize: 14,
    color: '#000',
    marginTop: 2,
    opacity: 0.7,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    // RN Android may not support 'gap' reliably; use margins
  },
  headerIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginRight: 8,
  },
  headerIconBtnPlain: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    marginRight: 8,
  },
  statusIndicator: {
    alignItems: 'center',
  },
  onlineStatus: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4caf50',
    marginBottom: 2,
  },
  statusText: {
    fontSize: 10,
    color: '#e8eaf6',
  },
  statusIndicatorPlain: {
    alignItems: 'center',
  },
  onlineStatusPlain: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#000',
    marginBottom: 2,
  },
  statusTextPlain: {
    fontSize: 10,
    color: '#000',
  },
  messagesContainer: {
    flex: 1,
    paddingHorizontal: 16,
    marginTop: 10,
  },
  footerContainer: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eef1f5',
    paddingTop: 6,
    paddingBottom: 8,
    borderColor: '#e6e6e6',
  },
  messageWrapper: {
    flexDirection: 'row',
    marginBottom: 16,
    alignItems: 'flex-end',
  },
  userMessageWrapper: {
    justifyContent: 'flex-end',
  },
  botMessageWrapper: {
    justifyContent: 'flex-start',
  },
  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e6e6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 4,
  },
  messageBubble: {
    maxWidth: width * 0.78,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  userMessage: {
    backgroundColor: '#000',
    borderBottomRightRadius: 6,
  },
  botMessage: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 6,
    borderWidth: 0,
  },
  confidenceContainer: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e6e6e6',
  },
  confidenceText: {
    fontSize: 12,
    color: '#000',
    fontWeight: '500',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userMessageText: {
    color: '#fff',
  },
  botMessageText: {
    color: '#000',
  },
  timestamp: {
    fontSize: 11,
    marginTop: 4,
  },
  userTimestamp: {
    color: 'rgba(255,255,255,0.7)',
    alignSelf: 'flex-end',
  },
  botTimestamp: {
    color: '#000',
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  typingText: {
    color: '#000',
    fontSize: 14,
    marginRight: 10,
  },
  typingDots: {
    flexDirection: 'row',
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#000',
    marginHorizontal: 1,
  },
  quickResponseContainer: {
    paddingHorizontal: 16,
    marginBottom: 10,
    height: 56,
  },
  quickResponseContent: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  quickResponseButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e6e6e6',
    alignSelf: 'center',
  },
  quickResponseText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
  inputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e6e6e6',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#fff',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    maxHeight: 110,
    paddingVertical: 8,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  sendButtonDisabled: {
    backgroundColor: '#e1e5e9',
  },
});

// Elegant markdown theme for bot responses
const markdownStyles = {
  body: {
    color: '#000',
    fontSize: 16,
    lineHeight: 22,
  },
  text: {
    color: '#000',
  },
  strong: {
    color: '#000',
  },
  heading1: {
    fontSize: 20,
    marginBottom: 8,
    color: '#000',
  },
  heading2: {
    fontSize: 18,
    marginBottom: 6,
    color: '#000',
  },
  bullet_list: {
    marginVertical: 6,
  },
  ordered_list: {
    marginVertical: 6,
  },
  list_item: {
    marginVertical: 2,
  },
  code_inline: {
    backgroundColor: '#fff',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
    color: '#000',
    borderWidth: 1,
    borderColor: '#e6e6e6',
  },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: '#e6e6e6',
    paddingLeft: 8,
    color: '#000',
  },
  link: {
    color: '#000',
  },
};