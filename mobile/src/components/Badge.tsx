import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { colors, borderRadius, typography, spacing } from '../constants/theme';
import { SkillLevel } from '../types';

interface BadgeProps {
  label: string;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'primary';
  size?: 'small' | 'medium';
  style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'default',
  size = 'medium',
  style,
}) => {
  return (
    <View style={[styles.container, styles[variant], styles[size], style]}>
      <Text style={[styles.text, styles[`${variant}Text`], styles[`${size}Text`]]}>
        {label}
      </Text>
    </View>
  );
};

interface SkillBadgeProps {
  level: SkillLevel;
  style?: ViewStyle;
}

const skillColors: Record<SkillLevel, { bg: string; text: string }> = {
  beginner: { bg: '#DCFCE7', text: '#166534' },
  intermediate: { bg: '#FEF3C7', text: '#92400E' },
  advanced: { bg: '#DBEAFE', text: '#1E40AF' },
  professional: { bg: '#F3E8FF', text: '#6B21A8' },
};

const skillLabels: Record<SkillLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  professional: 'Professional',
};

export const SkillBadge: React.FC<SkillBadgeProps> = ({ level, style }) => {
  const colorScheme = skillColors[level];

  return (
    <View
      style={[
        styles.container,
        styles.medium,
        { backgroundColor: colorScheme.bg },
        style,
      ]}
    >
      <Text style={[styles.text, styles.mediumText, { color: colorScheme.text }]}>
        {skillLabels[level]}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    borderRadius: borderRadius.full,
  },
  default: {
    backgroundColor: colors.backgroundTertiary,
  },
  success: {
    backgroundColor: '#DCFCE7',
  },
  warning: {
    backgroundColor: '#FEF3C7',
  },
  error: {
    backgroundColor: '#FEE2E2',
  },
  primary: {
    backgroundColor: colors.primaryLight + '20',
  },
  small: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  medium: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
  },
  text: {
    fontWeight: '500',
  },
  defaultText: {
    color: colors.textSecondary,
  },
  successText: {
    color: '#166534',
  },
  warningText: {
    color: '#92400E',
  },
  errorText: {
    color: '#991B1B',
  },
  primaryText: {
    color: colors.primary,
  },
  smallText: {
    fontSize: 10,
  },
  mediumText: {
    fontSize: 12,
  },
});
