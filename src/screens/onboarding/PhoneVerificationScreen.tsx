import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import { Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface PhoneVerificationScreenProps {
  navigation: any;
}

type Step = 'phone' | 'otp';

export const PhoneVerificationScreen: React.FC<PhoneVerificationScreenProps> = ({
  navigation,
}) => {
  const [step, setStep] = useState<Step>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [resendTimer, setResendTimer] = useState(0);
  const otpInputRefs = useRef<(TextInput | null)[]>([]);
  const progressWidth = useSharedValue(0);

  useEffect(() => {
    progressWidth.value = withTiming(step === 'phone' ? 75 : 100, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, [step]);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  const progressAnimatedStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }));

  const handleSendCode = () => {
    // TODO: Implement Firebase phone auth
    setStep('otp');
    setResendTimer(30);
  };

  const handleOtpChange = (value: string, index: number) => {
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = () => {
    // TODO: Implement OTP verification
    navigation.navigate('MainApp');
  };

  const handleResend = () => {
    if (resendTimer === 0) {
      // TODO: Resend OTP
      setResendTimer(30);
    }
  };

  const isPhoneValid = phoneNumber.length >= 10;
  const isOtpComplete = otp.every((digit) => digit !== '');

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <Animated.View entering={FadeIn.duration(300)} style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              if (step === 'otp') {
                setStep('phone');
              } else {
                navigation.goBack();
              }
            }}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <Animated.View style={[styles.progressFill, progressAnimatedStyle]} />
            </View>
          </View>
        </Animated.View>

        <View style={styles.content}>
          {step === 'phone' ? (
            <>
              <Animated.Text
                entering={FadeInDown.delay(100).duration(400).springify()}
                style={styles.title}
              >
                What's your phone number?
              </Animated.Text>
              <Animated.Text
                entering={FadeInDown.delay(200).duration(400).springify()}
                style={styles.subtitle}
              >
                We'll send you a verification code
              </Animated.Text>

              <Animated.View
                entering={FadeInDown.delay(300).duration(400).springify()}
                style={styles.phoneInputContainer}
              >
                <View style={styles.countryCode}>
                  <Text style={styles.countryCodeText}>+30</Text>
                  <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
                </View>
                <TextInput
                  style={styles.phoneInput}
                  placeholder="Phone number"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="number-pad"
                  value={phoneNumber}
                  onChangeText={(text) => setPhoneNumber(text.replace(/[^0-9]/g, ''))}
                  autoFocus
                  maxLength={10}
                />
              </Animated.View>
            </>
          ) : (
            <>
              <Animated.Text
                entering={FadeInDown.delay(100).duration(400).springify()}
                style={styles.title}
              >
                Enter verification code
              </Animated.Text>
              <Animated.Text
                entering={FadeInDown.delay(200).duration(400).springify()}
                style={styles.subtitle}
              >
                We sent a code to +30 {phoneNumber}
              </Animated.Text>

              <Animated.View
                entering={FadeInDown.delay(300).duration(400).springify()}
                style={styles.otpContainer}
              >
                {otp.map((digit, index) => (
                  <OtpInput
                    key={index}
                    ref={(ref) => {
                      otpInputRefs.current[index] = ref;
                    }}
                    value={digit}
                    onChangeText={(value) => handleOtpChange(value, index)}
                    onKeyPress={(key) => handleOtpKeyPress(key, index)}
                    autoFocus={index === 0}
                  />
                ))}
              </Animated.View>

              <Animated.View
                entering={FadeInDown.delay(400).duration(400).springify()}
                style={styles.resendContainer}
              >
                {resendTimer > 0 ? (
                  <Text style={styles.resendText}>
                    Resend code in {resendTimer}s
                  </Text>
                ) : (
                  <Pressable onPress={handleResend}>
                    <Text style={styles.resendLink}>Resend code</Text>
                  </Pressable>
                )}
              </Animated.View>
            </>
          )}
        </View>

        <Animated.View
          entering={FadeInUp.delay(500).duration(400).springify()}
          style={styles.footer}
        >
          <Button
            title={step === 'phone' ? 'Send Code' : 'Verify'}
            onPress={step === 'phone' ? handleSendCode : handleVerify}
            size="large"
            style={styles.button}
            disabled={step === 'phone' ? !isPhoneValid : !isOtpComplete}
          />
        </Animated.View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

interface OtpInputProps {
  value: string;
  onChangeText: (value: string) => void;
  onKeyPress: (key: string) => void;
  autoFocus?: boolean;
}

const OtpInput = React.forwardRef<TextInput, OtpInputProps>(
  ({ value, onChangeText, onKeyPress, autoFocus }, ref) => {
    const scale = useSharedValue(1);
    const borderColor = useSharedValue(colors.border);

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ scale: scale.value }],
      borderColor: borderColor.value,
    }));

    const handleFocus = () => {
      scale.value = withSpring(1.05);
      borderColor.value = withTiming(colors.primary);
    };

    const handleBlur = () => {
      scale.value = withSpring(1);
      borderColor.value = withTiming(value ? colors.primary : colors.border);
    };

    return (
      <Animated.View style={[styles.otpInputWrapper, animatedStyle]}>
        <TextInput
          ref={ref}
          style={styles.otpInput}
          value={value}
          onChangeText={(text) => {
            if (text.length <= 1) {
              onChangeText(text);
            }
          }}
          onKeyPress={({ nativeEvent }) => onKeyPress(nativeEvent.key)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          keyboardType="number-pad"
          maxLength={1}
          autoFocus={autoFocus}
          selectTextOnFocus
        />
      </Animated.View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressContainer: {
    flex: 1,
    marginLeft: spacing.md,
    marginRight: spacing.xl + spacing.md,
  },
  progressBar: {
    height: 4,
    backgroundColor: colors.backgroundTertiary,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  title: {
    ...typography.h2,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.xl,
  },
  phoneInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  countryCode: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
    gap: spacing.xs,
  },
  countryCodeText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    ...typography.body,
    color: colors.text,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  otpInputWrapper: {
    width: 48,
    height: 56,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpInput: {
    width: '100%',
    height: '100%',
    textAlign: 'center',
    ...typography.h2,
    color: colors.text,
  },
  resendContainer: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  resendText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  resendLink: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  button: {
    width: '100%',
  },
});
