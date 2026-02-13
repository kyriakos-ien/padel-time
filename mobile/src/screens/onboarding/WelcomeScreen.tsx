import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Pressable, Alert, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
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
  const { signInWithGoogle } = useAuth();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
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
    // TODO: Implement Apple Sign In
    Alert.alert('Coming Soon', 'Apple Sign-In will be available soon.');
  };

  const handleGoogleLogin = async () => {
    try {
      setIsGoogleLoading(true);

      // NOTE: iOS OAuth clients don't support implicit flow (response_type=id_token)
      // They require authorization code flow with PKCE, which needs backend changes
      // For now, use Web client ID on all platforms (it works with implicit flow)
      // TODO: Implement authorization code flow with PKCE for iOS/Android native clients
      const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
      
      if (!clientId) {
        Alert.alert(
          'Configuration Error',
          'Google Client ID is not configured. Please add EXPO_PUBLIC_GOOGLE_CLIENT_ID to your .env file.'
        );
        return; // finally block handles loading reset
      }

      const isExpoGo = Constants.appOwnership === 'expo';

      // Configure redirect URI based on platform and environment
      // For development builds, use localhost (Google Web client accepts this)
      let redirectUri: string;
      
      // Get Expo username from environment variable or app config
      const expoUsername = process.env.EXPO_PUBLIC_EXPO_USERNAME || Constants.expoConfig?.owner;
      const appSlug = Constants.expoConfig?.slug || 'PadelTime';

      if (!expoUsername) {
        console.error('Missing EXPO_PUBLIC_EXPO_USERNAME environment variable');
        Alert.alert('Configuration Error', 'Google Sign-In is not properly configured. Please contact support.');
        return; // finally block handles loading reset
      }

      // Build redirect URI dynamically
      redirectUri = `https://auth.expo.io/@${expoUsername}/${appSlug}`;

      if (isExpoGo) {
        console.log('Using Expo proxy URL for Expo Go');
      } else {
        console.log('Using Expo proxy URL for development build');
        console.log('⚠️ Note: Make sure this URL is in Google Console');
      }

      console.log('=== Google OAuth Configuration ===');
      console.log('Platform:', Platform.OS);
      console.log('Redirect URI:', redirectUri);
      console.log('Client ID:', clientId?.substring(0, 20) + '...');
      console.log('Is Expo Go:', isExpoGo);
      console.log('');
      console.log('⚠️ IMPORTANT: Add this EXACT redirect URI to Google Console:');
      console.log('   ', redirectUri);
      console.log('⚠️ Using Web client ID (iOS/Android clients require authorization code flow)');
      
      // Generate nonce for OpenID Connect implicit flow (required by Google for security)
      // The nonce prevents replay attacks and must be included in the ID token
      const randomBytes = await Crypto.getRandomBytesAsync(32);
      const nonce = Array.from(randomBytes)
        .map(byte => byte.toString(16).padStart(2, '0'))
        .join('');
      
      console.log('Generated nonce for OAuth request');

      // Google OAuth2 discovery endpoints
      const discovery: AuthSession.DiscoveryDocument = {
        authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenEndpoint: 'https://oauth2.googleapis.com/token',
        revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
      };

      // Create the auth request with nonce (required for id_token response type)
      const request = new AuthSession.AuthRequest({
        clientId: clientId,
        scopes: ['openid', 'profile', 'email'],
        responseType: AuthSession.ResponseType.IdToken,
        redirectUri,
        extraParams: {
          nonce: nonce, // Required for implicit flow security
        },
        usePKCE: false, // Not compatible with implicit flow
      });

      // Prompt the user for authentication
      console.log('Starting OAuth flow...');
      console.log('OAuth Request Config:', {
        clientId: clientId?.substring(0, 30) + '...',
        redirectUri,
        responseType: 'id_token',
        hasNonce: true,
        platform: Platform.OS,
      });
      
      const result = await request.promptAsync(discovery);

      console.log('Google Sign-In Result Type:', result.type);
      
      // Log full result for debugging
      if (result.type === 'error') {
        console.error('=== OAuth Error Details ===');
        console.error('Error:', result.error);
        console.error('Error Code:', result.error?.code);
        console.error('Error Message:', result.error?.message);
        console.error('Error Params:', result.params);
        
        // Check for specific Google OAuth errors
        const errorParam = result.params?.error;
        const errorDescription = result.params?.error_description;
        
        if (errorParam) {
          console.error('Google OAuth Error Param:', errorParam);
          console.error('Google OAuth Error Description:', errorDescription);
        }
      }

      if (result.type === 'success') {
        const { id_token, error, error_description } = result.params;

        // Check for errors in the response params (some errors come in success response)
        if (error) {
          console.error('OAuth error in response:', error, error_description);
          Alert.alert(
            'Sign In Error',
            error_description || error || 'An error occurred during Google sign-in'
          );
          return; // finally block handles loading reset
        }

        if (!id_token) {
          console.error('No ID token in response. Params:', result.params);
          Alert.alert(
            'Sign In Error',
            'No ID token received from Google. Please try again.'
          );
          return; // finally block handles loading reset
        }

        console.log('✅ Google ID Token received, length:', id_token.length);
        
        // Verify nonce in the ID token (security check)
        try {
          const tokenParts = id_token.split('.');
          if (tokenParts.length === 3) {
            const base64Url = tokenParts[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const payload = JSON.parse(
              decodeURIComponent(
                atob(base64)
                  .split('')
                  .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                  .join('')
              )
            );
            
            // Verify nonce matches (security check)
            if (payload.nonce !== nonce) {
              console.error('⚠️ Nonce mismatch! Security check failed');
              throw new Error('Security check failed: nonce mismatch');
            }
            
            console.log('✅ Nonce verification passed');
            console.log('Token payload:', {
              sub: payload.sub,
              email: payload.email,
              aud: payload.aud?.substring(0, 20) + '...',
            });
          }
        } catch (decodeError: any) {
          console.warn('Could not verify nonce (continuing anyway):', decodeError?.message);
          // Continue - backend will verify the token properly
        }

        // Send to backend for verification
        console.log('Sending ID token to backend for verification...');
        const authResult = await signInWithGoogle(id_token);

        if (!authResult.success) {
          console.error('❌ Authentication failed:', authResult.error);
          Alert.alert('Sign In Failed', authResult.error || 'Failed to sign in with Google');
          return; // finally block handles loading reset
        }

        // Handle new users who need phone verification
        if (authResult.requiresPhone) {
          console.log('✅ New user detected - navigating to phone verification');
          try {
            navigation.navigate('PhoneVerification', {
              source: 'google',
              googleIdToken: id_token,
            });
            console.log('✅ Successfully navigated to PhoneVerification');
          } catch (navError) {
            console.error('❌ Navigation error:', navError);
            Alert.alert('Navigation Error', 'Failed to navigate. Please try again.');
          }
          return; // finally block handles loading reset
        }

        console.log('✅ Existing user - navigating to main app');
        try {
          // Existing user - navigate to main app
          navigation.reset({
            index: 0,
            routes: [{ name: 'MainApp' }],
          });
          console.log('✅ Successfully navigated to MainApp');
        } catch (navError) {
          console.error('❌ Navigation error:', navError);
          Alert.alert('Navigation Error', 'Failed to navigate. Please try again.');
        }
      } else if (result.type === 'error') {
        console.error('❌ Google Sign-In Error:', result.error);
        const errorParam = result.params?.error;
        const errorDescription = result.params?.error_description;
        const errorMessage = errorDescription || errorParam || result.error?.message || 'An error occurred during Google sign-in';
        Alert.alert('Sign In Error', errorMessage);
      } else if (result.type === 'dismiss') {
        console.log('Google Sign-In dismissed by user');
        // User dismissed the modal - no action needed
      } else if (result.type === 'locked') {
        Alert.alert('Sign In Locked', 'Please unlock your device and try again.');
      }
    } catch (error: any) {
      console.error('Google Sign-In Exception:', error);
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
          label="Continue with Apple"
          onPress={handleAppleLogin}
          variant="dark"
          delay={500}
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
