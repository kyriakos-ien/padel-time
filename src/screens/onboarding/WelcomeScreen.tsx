import React, { useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface WelcomeScreenProps {
  navigation: any;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ navigation }) => {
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

  const handleAppleLogin = () => {
    // TODO: Implement Apple Sign In
    navigation.navigate('SkillLevel');
  };

  const handleGoogleLogin = () => {
    // TODO: Implement Google Sign In
    navigation.navigate('SkillLevel');
  };

  const handleEmailLogin = () => {
    // TODO: Implement Email Sign In
    navigation.navigate('SkillLevel');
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
          label="Continue with Google"
          onPress={handleGoogleLogin}
          variant="outline"
          delay={600}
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
}

const LoginButton: React.FC<LoginButtonProps> = ({
  icon,
  label,
  onPress,
  variant,
  delay,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.97);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1);
  };

  const isDark = variant === 'dark';

  return (
    <Animated.View entering={FadeInUp.delay(delay).duration(400).springify()}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        <Animated.View
          style={[
            styles.loginButton,
            isDark ? styles.loginButtonDark : styles.loginButtonOutline,
            animatedStyle,
          ]}
        >
          <Ionicons
            name={icon}
            size={22}
            color={isDark ? colors.background : colors.text}
            style={styles.buttonIcon}
          />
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
