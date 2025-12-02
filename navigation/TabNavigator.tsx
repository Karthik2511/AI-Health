import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

import HomeScreen from '../screens/HomeScreen';
import SymptomCheckerScreen from '../screens/SymptomCheckerScreen';
import VoiceAnalysisScreen from '../screens/VoiceAnalysisScreen';
import ImageDiagnosisScreen from '../screens/ImageDiagnosisScreen';
import WearableDataScreen from '../screens/WearableDataScreen';
import ChatAssistantScreen from '../screens/ChatAssistantScreen';

const Tab = createBottomTabNavigator();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.accent
  }
};

export default function TabNavigator() {
  return (
    <NavigationContainer theme={navTheme}>
      <Tab.Navigator
        initialRouteName="Home"
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: colors.text,
          tabBarInactiveTintColor: colors.muted,
          tabBarShowLabel: true,
          tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,
            height: 58
          },
          tabBarIcon: ({ color, size, focused }) => {
            let icon = 'ellipse';
            switch (route.name) {
              case 'Home': icon = 'home'; break;
              case 'Symptoms': icon = 'medkit'; break;
              case 'Voice': icon = 'mic'; break;
              case 'Image': icon = 'camera'; break;
              case 'Wearable': icon = 'watch'; break;
              case 'Chat': icon = 'chatbubbles'; break;
            }
            return (
              <Ionicons
                name={icon as any}
                size={size - (focused ? 0 : 2)}
                color={color}
                style={{ opacity: focused ? 1 : 0.75 }}
              />
            );
          }
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Symptoms" component={SymptomCheckerScreen} />
        <Tab.Screen name="Voice" component={VoiceAnalysisScreen} />
        <Tab.Screen name="Image" component={ImageDiagnosisScreen} />
        <Tab.Screen name="Wearable" component={WearableDataScreen} />
        <Tab.Screen name="Chat" component={ChatAssistantScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
