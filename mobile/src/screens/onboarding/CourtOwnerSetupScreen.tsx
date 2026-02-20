import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Input } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface CourtOwnerSetupScreenProps {
  navigation: any;
}

export const CourtOwnerSetupScreen: React.FC<CourtOwnerSetupScreenProps> = ({
  navigation,
}) => {
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleCreateAccount = () => {
    // In a real app, this would create the court owner account
    navigation.reset({
      index: 0,
      routes: [{ name: 'CourtOwnerApp' }],
    });
  };

  const isValid =
    businessName.length > 0 &&
    email.length > 0 &&
    phone.length > 0 &&
    password.length >= 8;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.iconContainer}>
          <View style={styles.iconCircle}>
            <Ionicons name="business" size={32} color={colors.primary} />
          </View>
        </View>

        <Text style={styles.title}>Set up your venue</Text>
        <Text style={styles.subtitle}>
          Create an account to list your courts and manage bookings
        </Text>

        <Input
          label="Business Name"
          placeholder="Your venue name"
          value={businessName}
          onChangeText={setBusinessName}
          autoCapitalize="words"
          leftIcon={
            <Ionicons name="storefront-outline" size={20} color={colors.textTertiary} />
          }
        />

        <Input
          label="Business Email"
          placeholder="contact@yourvenue.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          leftIcon={
            <Ionicons name="mail-outline" size={20} color={colors.textTertiary} />
          }
        />

        <Input
          label="Phone Number"
          placeholder="+1 234 567 8900"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          leftIcon={
            <Ionicons name="call-outline" size={20} color={colors.textTertiary} />
          }
        />

        <Input
          label="Password"
          placeholder="Minimum 8 characters"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          leftIcon={
            <Ionicons
              name="lock-closed-outline"
              size={20}
              color={colors.textTertiary}
            />
          }
          rightIcon={
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={colors.textTertiary}
              />
            </TouchableOpacity>
          }
        />

        <View style={styles.benefitsContainer}>
          <Text style={styles.benefitsTitle}>Why join PadelTime?</Text>
          <BenefitItem
            icon="calendar"
            text="Easy online booking management"
          />
          <BenefitItem
            icon="people"
            text="Reach thousands of active players"
          />
          <BenefitItem
            icon="analytics"
            text="Track your venue's performance"
          />
          <BenefitItem
            icon="card"
            text="Secure payment processing"
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="Create Venue Account"
          onPress={handleCreateAccount}
          size="large"
          style={styles.button}
          disabled={!isValid}
        />
      </View>
    </SafeAreaView>
  );
};

interface BenefitItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
}

const BenefitItem: React.FC<BenefitItemProps> = ({ icon, text }) => (
  <View style={styles.benefitItem}>
    <Ionicons name={icon} size={20} color={colors.secondary} />
    <Text style={styles.benefitText}>{text}</Text>
  </View>
);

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
  iconContainer: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryLight + '15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h2,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  benefitsContainer: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  benefitsTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.md,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  benefitText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
  },
  button: {
    width: '100%',
  },
});
