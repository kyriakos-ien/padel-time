import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  withSpring,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { colors, typography } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';

const { width, height } = Dimensions.get('window');

// Position calculations for the ball to land on the 'i'
const BALL_SIZE = 24;
const LOGO_TEXT_WIDTH = 200; // Approximate width of "PadelTime"
const I_POSITION_RATIO = 0.72; // 'i' is roughly at 72% of the text width (Padel T-i-me)
const FINAL_X = (width - LOGO_TEXT_WIDTH) / 2 + LOGO_TEXT_WIDTH * I_POSITION_RATIO - BALL_SIZE / 2;
const FINAL_Y = height * 0.42; // Position above the text

interface SplashScreenProps {
  navigation: any;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ navigation }) => {
  const { isAuthenticated, isInitialized, user } = useAuth();
  const [animationComplete, setAnimationComplete] = useState(false);

  const ballY = useSharedValue(-100);
  const ballX = useSharedValue(width / 2 - BALL_SIZE / 2);
  const ballScale = useSharedValue(1);
  const ballRotation = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const logoOpacity = useSharedValue(0);

  const onAnimationDone = () => {
    setAnimationComplete(true);
  };

  // Navigate when both animation is done and auth is initialized
  useEffect(() => {
    if (!animationComplete || !isInitialized) return;

    if (isAuthenticated) {
      if (user?.role === 'CLUB_OWNER') {
        navigation.replace('CourtOwnerApp');
      } else {
        navigation.replace('MainApp');
      }
    } else {
      navigation.replace('Welcome');
    }
  }, [animationComplete, isInitialized, isAuthenticated, user]);

  useEffect(() => {
    // Ball bouncing animation sequence
    // First bounce - high
    ballY.value = withSequence(
      withTiming(height * 0.5, { duration: 300, easing: Easing.in(Easing.quad) }),
      // Bounce up
      withTiming(height * 0.25, { duration: 200, easing: Easing.out(Easing.quad) }),
      // Second bounce - medium
      withTiming(height * 0.5, { duration: 200, easing: Easing.in(Easing.quad) }),
      // Bounce up less
      withTiming(height * 0.35, { duration: 150, easing: Easing.out(Easing.quad) }),
      // Third bounce - small, settle at final position
      withTiming(FINAL_Y, { duration: 150, easing: Easing.inOut(Easing.quad) })
    );

    // Ball moves horizontally to land on the 'i'
    ballX.value = withDelay(
      600,
      withTiming(FINAL_X, { duration: 400, easing: Easing.out(Easing.cubic) })
    );

    // Ball rotation during bouncing
    ballRotation.value = withSequence(
      withTiming(360, { duration: 500 }),
      withTiming(720, { duration: 500 })
    );

    // Squash effect on bounces
    ballScale.value = withSequence(
      withTiming(1, { duration: 300 }),
      withTiming(0.8, { duration: 50 }),
      withSpring(1, { damping: 8 }),
      withDelay(150, withTiming(0.85, { duration: 50 })),
      withSpring(1, { damping: 10 }),
      withDelay(100, withTiming(0.9, { duration: 50 })),
      withSpring(1, { damping: 12 })
    );

    // Fade in logo when ball starts settling
    logoOpacity.value = withDelay(
      700,
      withTiming(1, { duration: 300 })
    );

    // Fade in text after ball settles
    textOpacity.value = withDelay(
      800,
      withTiming(1, { duration: 300 }, () => {
        runOnJS(onAnimationDone)();
      })
    );
  }, []);

  const ballAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: ballY.value },
      { translateX: ballX.value - width / 2 + BALL_SIZE / 2 },
      { scale: ballScale.value },
      { rotate: `${ballRotation.value}deg` },
    ],
  }));

  const logoAnimatedStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
  }));

  const textAnimatedStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  return (
    <View style={styles.container}>
      {/* Bouncing Ball */}
      <Animated.View style={[styles.ball, ballAnimatedStyle]}>
        <Ionicons name="tennisball" size={BALL_SIZE} color={colors.primary} />
      </Animated.View>

      {/* Logo Text */}
      <Animated.View style={[styles.logoContainer, logoAnimatedStyle]}>
        <Animated.Text style={[styles.logoText, textAnimatedStyle]}>
          Padel
        </Animated.Text>
        <View style={styles.iContainer}>
          {/* The 'i' without the dot - ball becomes the dot */}
          <Animated.Text style={[styles.logoTextI, textAnimatedStyle]}>
            T
          </Animated.Text>
          <Animated.View style={[styles.iBase, textAnimatedStyle]}>
            <Text style={styles.logoTextI}>i</Text>
          </Animated.View>
          <Animated.Text style={[styles.logoTextI, textAnimatedStyle]}>
            me
          </Animated.Text>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ball: {
    position: 'absolute',
    top: 0,
    left: width / 2 - BALL_SIZE / 2,
    zIndex: 10,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  logoText: {
    ...typography.h1,
    fontSize: 36,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.5,
  },
  iContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  iBase: {
    marginTop: 4, // Offset to account for missing dot
  },
  logoTextI: {
    ...typography.h1,
    fontSize: 36,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.5,
  },
});
