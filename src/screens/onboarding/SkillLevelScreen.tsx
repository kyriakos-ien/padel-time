import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Pressable,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeIn,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { SkillLevel } from '../../types';
import { useAuth } from '../../contexts/AuthContext';

interface SkillLevelScreenProps {
  navigation: any;
}

// Map frontend skill levels to backend numeric levels (1-10)
const skillLevelToNumber: Record<SkillLevel, number> = {
  beginner: 2,
  intermediate: 4,
  advanced: 7,
  professional: 9,
};

const skillLevels: { level: SkillLevel; title: string; description: string }[] = [
  {
    level: 'beginner',
    title: 'Beginner',
    description: 'New to padel or still learning the basics',
  },
  {
    level: 'intermediate',
    title: 'Intermediate',
    description: 'Comfortable with rallies and basic tactics',
  },
  {
    level: 'advanced',
    title: 'Advanced',
    description: 'Strong technique and competitive experience',
  },
  {
    level: 'professional',
    title: 'Professional',
    description: 'Tournament-level player with extensive experience',
  },
];

export const SkillLevelScreen: React.FC<SkillLevelScreenProps> = ({
  navigation,
}) => {
  const { updateProfile, isLoading } = useAuth();
  const [selectedLevel, setSelectedLevel] = useState<SkillLevel | null>(null);
  const progressWidth = useSharedValue(0);

  useEffect(() => {
    progressWidth.value = withTiming(50, {
      duration: 600,
      easing: Easing.out(Easing.cubic),
    });
  }, []);

  const progressAnimatedStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }));

  const handleContinue = async () => {
    if (!selectedLevel) return;

    const numericLevel = skillLevelToNumber[selectedLevel];
    const result = await updateProfile({ level: numericLevel });

    if (result.success) {
      navigation.navigate('LocationSetup');
    } else {
      Alert.alert('Error', result.error || 'Failed to save skill level');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Animated.View
        entering={FadeIn.duration(300)}
        style={styles.header}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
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
        <Animated.Text
          entering={FadeInDown.delay(100).duration(400).springify()}
          style={styles.title}
        >
          What's your skill level?
        </Animated.Text>
        <Animated.Text
          entering={FadeInDown.delay(200).duration(400).springify()}
          style={styles.subtitle}
        >
          This helps us match you with the right players
        </Animated.Text>

        <View style={styles.optionsContainer}>
          {skillLevels.map((item, index) => (
            <SkillOption
              key={item.level}
              level={item.level}
              title={item.title}
              description={item.description}
              selected={selectedLevel === item.level}
              onPress={() => setSelectedLevel(item.level)}
              delay={250 + index * 80}
            />
          ))}
        </View>
      </View>

      <Animated.View
        entering={FadeInUp.delay(600).duration(400).springify()}
        style={styles.footer}
      >
        <Button
          title={isLoading ? "Saving..." : "Continue"}
          onPress={handleContinue}
          size="large"
          style={styles.button}
          disabled={!selectedLevel || isLoading}
        />
      </Animated.View>
    </SafeAreaView>
  );
};

interface SkillOptionProps {
  level: SkillLevel;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  delay: number;
}

const SkillOption: React.FC<SkillOptionProps> = ({
  level,
  title,
  description,
  selected,
  onPress,
  delay,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98);
  };

  const handlePressOut = () => {
    scale.value = withSpring(1);
  };

  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(350).springify()}>
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
      >
        <Animated.View
          style={[
            styles.option,
            selected && styles.optionSelected,
            animatedStyle,
          ]}
        >
          <View style={styles.optionContent}>
            <Text
              style={[
                styles.optionTitle,
                selected && styles.optionTitleSelected,
              ]}
            >
              {title}
            </Text>
            <Text style={styles.optionDescription}>{description}</Text>
          </View>
          <View
            style={[
              styles.radio,
              selected && styles.radioSelected,
            ]}
          >
            {selected && (
              <Animated.View
                entering={FadeIn.duration(200).springify()}
                style={styles.radioInner}
              />
            )}
          </View>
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
  optionsContainer: {
    gap: spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '08',
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  optionTitleSelected: {
    color: colors.primary,
  },
  optionDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.md,
  },
  radioSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  button: {
    width: '100%',
  },
});
