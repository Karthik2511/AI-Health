import 'react-native-gesture-handler';
import React from 'react';
// Dev-only: install prop guard to catch string→boolean issues early
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { installPropStringGuard } = require('./dev/propGuard');
    installPropStringGuard();
  } catch {
    // best-effort only
  }
}
import TabNavigator from './navigation/TabNavigator';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'react-native';

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <TabNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}