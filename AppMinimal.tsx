import 'react-native-gesture-handler';
import React from 'react';
import { View, Text } from 'react-native';

export default function AppMinimal() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}>
      <Text style={{ fontSize: 18, fontWeight: '600' }}>Minimal Root Loaded</Text>
    </View>
  );
}
