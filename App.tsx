import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { AppNavigator } from './src/navigation';
import { AppProvider } from './src/contexts';
import { SubmitScoreModal } from './src/components';

export default function App() {
  return (
    <AppProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <AppNavigator />
        <SubmitScoreModal />
      </NavigationContainer>
    </AppProvider>
  );
}
