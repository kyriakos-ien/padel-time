import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  SplashScreen,
  WelcomeScreen,
  SkillLevelScreen,
  LocationSetupScreen,
  PhoneVerificationScreen,
  LoginScreen,
  CreateAccountScreen,
} from '../screens/onboarding';
import { CourtDetailScreen, MatchDetailScreen, CreateGameScreen, AchievementsScreen, FriendsScreen, SettingsScreen, SubmitResultScreen, ConfirmResultScreen, HelpScreen, ContactSupportScreen } from '../screens/player';
import { PlayerTabNavigator } from './PlayerTabNavigator';
import { CourtOwnerTabNavigator } from './CourtOwnerTabNavigator';

const Stack = createNativeStackNavigator();

// Custom animation configuration for smooth onboarding transitions
const onboardingScreenOptions = {
  headerShown: false,
  animation: 'fade_from_bottom' as const,
  animationDuration: 350,
  gestureEnabled: true,
  customAnimationOnGesture: true,
};

// Fade transition for Welcome screen
const welcomeScreenOptions = {
  headerShown: false,
  animation: 'fade' as const,
  animationDuration: 400,
};

// Slide with fade for main onboarding flow
const slideUpFadeOptions = {
  headerShown: false,
  animation: 'slide_from_right' as const,
  animationDuration: 300,
  gestureEnabled: true,
};

// Special transition when entering main app
const mainAppTransitionOptions = {
  headerShown: false,
  animation: 'fade' as const,
  animationDuration: 500,
  gestureEnabled: false,
};

export const AppNavigator = () => {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        animationDuration: 300,
      }}
    >
      {/* Splash Screen */}
      <Stack.Screen
        name="Splash"
        component={SplashScreen}
        options={{
          headerShown: false,
          animation: 'none',
        }}
      />
      {/* Onboarding Screens with custom animations */}
      <Stack.Screen
        name="Welcome"
        component={WelcomeScreen}
        options={welcomeScreenOptions}
      />
      <Stack.Screen
        name="SkillLevel"
        component={SkillLevelScreen}
        options={{
          ...onboardingScreenOptions,
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="LocationSetup"
        component={LocationSetupScreen}
        options={slideUpFadeOptions}
      />
      <Stack.Screen
        name="PhoneVerification"
        component={PhoneVerificationScreen}
        options={slideUpFadeOptions}
      />
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{
          ...onboardingScreenOptions,
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="CreateAccount"
        component={CreateAccountScreen}
        options={{
          ...onboardingScreenOptions,
          animation: 'slide_from_bottom',
        }}
      />

      {/* Main App - Player */}
      <Stack.Screen
        name="MainApp"
        component={PlayerTabNavigator}
        options={mainAppTransitionOptions}
      />

      {/* Main App - Court Owner */}
      <Stack.Screen
        name="CourtOwnerApp"
        component={CourtOwnerTabNavigator}
        options={mainAppTransitionOptions}
      />

      {/* Detail Screens */}
      <Stack.Screen
        name="CourtDetail"
        component={CourtDetailScreen}
        options={{
          animation: 'slide_from_bottom',
          animationDuration: 300,
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
      <Stack.Screen
        name="MatchDetail"
        component={MatchDetailScreen}
        options={{
          animation: 'slide_from_bottom',
          animationDuration: 300,
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
      <Stack.Screen
        name="CreateGame"
        component={CreateGameScreen}
        options={{
          animation: 'slide_from_bottom',
          animationDuration: 300,
          gestureEnabled: true,
          gestureDirection: 'vertical',
        }}
      />
      <Stack.Screen
        name="Achievements"
        component={AchievementsScreen}
        options={{
          animation: 'slide_from_right',
          animationDuration: 300,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="Friends"
        component={FriendsScreen}
        options={{
          animation: 'slide_from_right',
          animationDuration: 300,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          animation: 'slide_from_right',
          animationDuration: 300,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="SubmitResult"
        component={SubmitResultScreen}
        options={{
          animation: 'slide_from_bottom',
          animationDuration: 300,
          gestureEnabled: false, // Blocking screen - prevent swipe to dismiss
          presentation: 'modal',
        }}
      />
      <Stack.Screen
        name="ConfirmResult"
        component={ConfirmResultScreen}
        options={{
          animation: 'slide_from_right',
          animationDuration: 300,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="Help"
        component={HelpScreen}
        options={{
          animation: 'slide_from_right',
          animationDuration: 300,
          gestureEnabled: true,
        }}
      />
      <Stack.Screen
        name="ContactSupport"
        component={ContactSupportScreen}
        options={{
          animation: 'slide_from_right',
          animationDuration: 300,
          gestureEnabled: true,
        }}
      />
    </Stack.Navigator>
  );
};
