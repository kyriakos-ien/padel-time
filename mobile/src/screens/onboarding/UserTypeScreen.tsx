import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { UserType } from '../../types';

interface UserTypeScreenProps {
  navigation: any;
}

export const UserTypeScreen: React.FC<UserTypeScreenProps> = ({ navigation }) => {
  const [selectedType, setSelectedType] = useState<UserType | null>(null);

  const handleContinue = () => {
    if (selectedType === 'player') {
      navigation.navigate('SkillLevel');
    } else {
      navigation.navigate('CourtOwnerSetup');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Animated.View
        entering={FadeInDown.duration(300)}
        style={styles.header}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </Animated.View>

      <View style={styles.content}>
        <Animated.Text
          entering={FadeInDown.delay(100).duration(400).springify()}
          style={styles.title}
        >
          How will you use PadelTime?
        </Animated.Text>
        <Animated.Text
          entering={FadeInDown.delay(200).duration(400).springify()}
          style={styles.subtitle}
        >
          Choose your role to personalize your experience
        </Animated.Text>

        <View style={styles.optionsContainer}>
          <TypeOption
            icon="person"
            title="Player"
            description="Find matches, book courts, and connect with other players"
            selected={selectedType === 'player'}
            onPress={() => setSelectedType('player')}
            delay={300}
          />
          <TypeOption
            icon="business"
            title="Court Owner"
            description="List your courts and manage bookings"
            selected={selectedType === 'courtOwner'}
            onPress={() => setSelectedType('courtOwner')}
            delay={400}
          />
        </View>
      </View>

      <Animated.View
        entering={FadeInUp.delay(500).duration(400).springify()}
        style={styles.footer}
      >
        <Button
          title="Continue"
          onPress={handleContinue}
          size="large"
          style={styles.button}
          disabled={!selectedType}
        />
      </Animated.View>
    </SafeAreaView>
  );
};

interface TypeOptionProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  delay: number;
}

const TypeOption: React.FC<TypeOptionProps> = ({
  icon,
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
    <Animated.View entering={FadeInDown.delay(delay).duration(400).springify()}>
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
          <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>
            <Ionicons
              name={icon}
              size={32}
              color={selected ? colors.primary : colors.textSecondary}
            />
          </View>
          <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>
            {title}
          </Text>
          <Text style={styles.optionDescription}>{description}</Text>
          <View style={[styles.radio, selected && styles.radioSelected]}>
            {selected && (
              <Animated.View
                entering={FadeInDown.duration(200).springify()}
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
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: spacing.md,
  },
  option: {
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '08',
  },
  optionIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.backgroundTertiary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  optionIconSelected: {
    backgroundColor: colors.primaryLight + '20',
  },
  optionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  optionTitleSelected: {
    color: colors.primary,
  },
  optionDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  radio: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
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
