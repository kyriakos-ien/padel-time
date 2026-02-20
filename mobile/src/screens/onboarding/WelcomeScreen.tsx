import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Pressable, Alert, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';

interface WelcomeScreenProps {
  navigation: any;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ navigation }) => {
  const { signInWithGoogle, signInWithApple } = useAuth();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isAppleLoading, setIsAppleLoading] = useState(false);
  const logoScale = useSharedValue(0.8);
  const logoOpacity = useSharedValue(0);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 400 });
    logoScale.value = withSpring(1, {
      damping: 12,
      stiffness: 100,
    });
  }, []);

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const handleAppleLogin = async () => {
    if (Platform.OS !== 'ios') {
      Alert.alert('Not Available', 'Apple Sign-In is only available on iOS devices.');
      return;
    }

    try {
      setIsAppleLoading(true);

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (!credential.identityToken) {
        Alert.alert('Sign In Error', 'No identity token received from Apple. Please try again.');
        return;
      }

      // Apple only provides name on first sign-in, so capture it now
      const userData = {
        first_name: credential.fullName?.givenName || undefined,
        last_name: credential.fullName?.familyName || undefined,
      };

      const result = await signInWithApple(credential.identityToken, userData);

      if (!result.success) {
        Alert.alert('Sign In Failed', result.error || 'Failed to sign in with Apple');
        return;
      }

      if (result.requiresPhone) {
        navigation.navigate('PhoneVerification', {
          source: 'apple',
          appleIdToken: credential.identityToken,
          firstName: userData.first_name,
          lastName: userData.last_name,
        });
        return;
      }

      // Existing user — go to main app
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainApp' }],
      });
    } catch (e: any) {
      if (e.code === 'ERR_REQUEST_CANCELED') {
        // User cancelled — no action needed
        return;
      }
      console.error('Apple Sign-In error:', e);
      Alert.alert('Sign In Error', e.message || 'An error occurred during Apple sign-in.');
    } finally {
      setIsAppleLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsGoogleLoading(true);

      // Configure GoogleSignin (safe to call multiple times, idempotent)
      GoogleSignin.configure({
        webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
        iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
        scopes: ['profile', 'email'],
      });

      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();

      if (!response.data?.idToken) {
        Alert.alert('Sign In Error', 'No ID token received from Google. Please try again.');
        return;
      }

      const idToken = response.data.idToken;

      // Send to backend for verification
      const authResult = await signInWithGoogle(idToken);

      if (!authResult.success) {
        Alert.alert('Sign In Failed', authResult.error || 'Failed to sign in with Google');
        return;
      }

      if (authResult.requiresPhone) {
        navigation.navigate('PhoneVerification', {
          source: 'google',
          googleIdToken: idToken,
          firstName: response.data?.user.givenName || undefined,
          lastName: response.data?.user.familyName || undefined,
        });
        return;
      }

      // Existing user — go to main app
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainApp' }],
      });
    } catch (error: any) {
      if (isErrorWithCode(error)) {
        switch (error.code) {
          case statusCodes.SIGN_IN_CANCELLED:
            // User cancelled — no action needed
            return;
          case statusCodes.IN_PROGRESS:
            // Sign-in already in progress
            return;
          case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            Alert.alert('Error', 'Google Play Services is not available on this device.');
            return;
        }
      }
      console.error('Google Sign-In error:', error);
      Alert.alert(
        'Sign In Error',
        error.message || 'An error occurred during Google sign-in. Please try again.'
      );
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleEmailLogin = () => {
    navigation.navigate('CreateAccount');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Logo and Branding */}
        <Animated.View style={[styles.logoContainer, logoAnimatedStyle]}>
          <View style={styles.logoCircle}>
            <Ionicons name="tennisball" size={56} color={colors.primary} />
          </View>
        </Animated.View>

        <Animated.Text
          entering={FadeInDown.delay(100).duration(400).springify()}
          style={styles.title}
        >
          PadelTime
        </Animated.Text>

        <Animated.Text
          entering={FadeInDown.delay(200).duration(400).springify()}
          style={styles.subtitle}
        >
          Find players, book courts, and elevate your padel game
        </Animated.Text>
      </View>

      {/* Login Options */}
      <Animated.View
        entering={FadeInUp.delay(400).duration(500).springify()}
        style={styles.footer}
      >
        <LoginButton
          icon="logo-apple"
          label={isAppleLoading ? "Signing in..." : "Continue with Apple"}
          onPress={handleAppleLogin}
          variant="dark"
          delay={500}
          disabled={isAppleLoading}
        />
        <LoginButton
          icon="logo-google"
          label={isGoogleLoading ? "Signing in..." : "Continue with Google"}
          onPress={handleGoogleLogin}
          variant="outline"
          delay={600}
          disabled={isGoogleLoading}
        />
        <LoginButton
          icon="mail"
          label="Continue with Email"
          onPress={handleEmailLogin}
          variant="outline"
          delay={700}
        />

        <Animated.View
          entering={FadeInUp.delay(850).duration(400).springify()}
          style={styles.loginLinkContainer}
        >
          <Text style={styles.loginText}>Already have an account? </Text>
          <Pressable onPress={() => navigation.navigate('Login')}>
            <Text style={styles.loginLink}>Log in</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </SafeAreaView>
  );
};

interface LoginButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  variant: 'dark' | 'outline';
  delay: number;
  disabled?: boolean;
}

const LoginButton: React.FC<LoginButtonProps> = ({
  icon,
  label,
  onPress,
  variant,
  delay,
  disabled = false,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: disabled ? 0.6 : 1,
  }));

  const handlePressIn = () => {
    if (!disabled) {
      scale.value = withSpring(0.97);
    }
  };

  const handlePressOut = () => {
    if (!disabled) {
      scale.value = withSpring(1);
    }
  };

  const isDark = variant === 'dark';

  return (
    <Animated.View entering={FadeInUp.delay(delay).duration(400).springify()}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
      >
        <Animated.View
          style={[
            styles.loginButton,
            isDark ? styles.loginButtonDark : styles.loginButtonOutline,
            animatedStyle,
          ]}
        >
          {!disabled && (
            <Ionicons
              name={icon}
              size={22}
              color={isDark ? colors.background : colors.text}
              style={styles.buttonIcon}
            />
          )}
          {disabled && (
            <ActivityIndicator
              size="small"
              color={isDark ? colors.background : colors.text}
              style={styles.buttonIcon}
            />
          )}
          <Text
            style={[
              styles.buttonLabel,
              isDark ? styles.buttonLabelDark : styles.buttonLabelOutline,
            ]}
          >
            {label}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: spacing.lg,
  },
  logoCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: colors.primaryLight + '15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h1,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
    lineHeight: 24,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: borderRadius.md,
  },
  loginButtonDark: {
    backgroundColor: colors.text,
  },
  loginButtonOutline: {
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  buttonIcon: {
    marginRight: spacing.sm,
  },
  buttonLabel: {
    ...typography.body,
    fontWeight: '600',
  },
  buttonLabelDark: {
    color: colors.background,
  },
  buttonLabelOutline: {
    color: colors.text,
  },
  loginLinkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  loginText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  loginLink: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
});
