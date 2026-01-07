import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface SettingsScreenProps {
  navigation: any;
}

// Mock user data
const userData = {
  name: 'John Doe',
  email: 'john.doe@email.com',
  phone: '+34 612 345 678',
  dateOfBirth: '15 March 1990',
};

// Settings Row Component
interface SettingsRowProps {
  icon: string;
  iconColor?: string;
  label: string;
  value?: string;
  onPress?: () => void;
  showChevron?: boolean;
  rightElement?: React.ReactNode;
  destructive?: boolean;
}

const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  iconColor = colors.textSecondary,
  label,
  value,
  onPress,
  showChevron = true,
  rightElement,
  destructive = false,
}) => {
  const content = (
    <View style={styles.settingsRow}>
      <View style={[styles.settingsIconContainer, { backgroundColor: iconColor + '15' }]}>
        <Ionicons name={icon as any} size={20} color={iconColor} />
      </View>
      <View style={styles.settingsContent}>
        <Text style={[styles.settingsLabel, destructive && styles.destructiveText]}>
          {label}
        </Text>
        {value && <Text style={styles.settingsValue}>{value}</Text>}
      </View>
      {rightElement}
      {showChevron && !rightElement && (
        <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

// Section Header Component
interface SectionHeaderProps {
  title: string;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({ title }) => (
  <Text style={styles.sectionHeader}>{title}</Text>
);

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ navigation }) => {
  const [pushNotifications, setPushNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [matchReminders, setMatchReminders] = useState(true);
  const [newPlayerAlerts, setNewPlayerAlerts] = useState(false);

  const handleEditField = (field: string, currentValue: string) => {
    Alert.alert(
      `Edit ${field}`,
      `Current: ${currentValue}`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Edit', onPress: () => console.log(`Edit ${field}`) },
      ]
    );
  };

  const handlePaymentMethods = () => {
    Alert.alert(
      'Payment Methods',
      'Manage your saved cards and payment options',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add Card', onPress: () => console.log('Add card') },
      ]
    );
  };

  const handleHelp = () => {
    Alert.alert(
      'Help & Support',
      'How can we help you?\n\nEmail: support@padeltime.com\nPhone: +34 900 123 456\n\nFAQ and guides available in the app.',
      [{ text: 'OK' }]
    );
  };

  const handleRankingInfo = () => {
    Alert.alert(
      'How Ranking Works',
      'Your ranking is calculated based on:\n\n' +
      '• Match wins and losses\n' +
      '• Opponent skill level\n' +
      '• Score difference\n' +
      '• Recent performance\n\n' +
      'Rankings update after each match. Play more to climb the leaderboard!',
      [{ text: 'Got it' }]
    );
  };

  const handleTermsOfUse = () => {
    Alert.alert(
      'Terms of Use',
      'By using PadelTime, you agree to our terms and conditions.\n\n' +
      'Last updated: January 2024\n\n' +
      'For the full terms, visit:\npadeltime.com/terms',
      [{ text: 'OK' }]
    );
  };

  const handlePrivacyPolicy = () => {
    Alert.alert(
      'Privacy Policy',
      'We take your privacy seriously.\n\n' +
      'We collect:\n' +
      '• Account information\n' +
      '• Match history\n' +
      '• Location (for nearby courts)\n\n' +
      'For the full policy, visit:\npadeltime.com/privacy',
      [{ text: 'OK' }]
    );
  };

  const handleLanguage = () => {
    Alert.alert(
      'Language',
      'Select your preferred language',
      [
        { text: 'English', onPress: () => console.log('English') },
        { text: 'Spanish', onPress: () => console.log('Spanish') },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone. All your data, match history, and rankings will be permanently deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Confirm Deletion',
              'Type DELETE to confirm account deletion.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Confirm', style: 'destructive', onPress: () => navigation.navigate('Welcome') },
              ]
            );
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Log Out', style: 'destructive', onPress: () => navigation.navigate('Welcome') },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Account Section */}
        <SectionHeader title="Account" />
        <View style={styles.section}>
          <SettingsRow
            icon="person-outline"
            iconColor={colors.primary}
            label="Name"
            value={userData.name}
            onPress={() => handleEditField('Name', userData.name)}
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="mail-outline"
            iconColor={colors.primary}
            label="Email"
            value={userData.email}
            onPress={() => handleEditField('Email', userData.email)}
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="call-outline"
            iconColor={colors.primary}
            label="Phone"
            value={userData.phone}
            onPress={() => handleEditField('Phone', userData.phone)}
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="calendar-outline"
            iconColor={colors.primary}
            label="Date of Birth"
            value={userData.dateOfBirth}
            onPress={() => handleEditField('Date of Birth', userData.dateOfBirth)}
          />
        </View>

        {/* Payment Section */}
        <SectionHeader title="Payment" />
        <View style={styles.section}>
          <SettingsRow
            icon="card-outline"
            iconColor={colors.secondary}
            label="Payment Methods"
            value="Visa •••• 4242"
            onPress={handlePaymentMethods}
          />
        </View>

        {/* Notifications Section */}
        <SectionHeader title="Notifications" />
        <View style={styles.section}>
          <SettingsRow
            icon="notifications-outline"
            iconColor={colors.warning}
            label="Push Notifications"
            showChevron={false}
            rightElement={
              <Switch
                value={pushNotifications}
                onValueChange={setPushNotifications}
                trackColor={{ false: colors.border, true: colors.primary + '50' }}
                thumbColor={pushNotifications ? colors.primary : colors.textTertiary}
              />
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="mail-outline"
            iconColor={colors.warning}
            label="Email Notifications"
            showChevron={false}
            rightElement={
              <Switch
                value={emailNotifications}
                onValueChange={setEmailNotifications}
                trackColor={{ false: colors.border, true: colors.primary + '50' }}
                thumbColor={emailNotifications ? colors.primary : colors.textTertiary}
              />
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="time-outline"
            iconColor={colors.warning}
            label="Match Reminders"
            showChevron={false}
            rightElement={
              <Switch
                value={matchReminders}
                onValueChange={setMatchReminders}
                trackColor={{ false: colors.border, true: colors.primary + '50' }}
                thumbColor={matchReminders ? colors.primary : colors.textTertiary}
              />
            }
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="people-outline"
            iconColor={colors.warning}
            label="New Player Alerts"
            showChevron={false}
            rightElement={
              <Switch
                value={newPlayerAlerts}
                onValueChange={setNewPlayerAlerts}
                trackColor={{ false: colors.border, true: colors.primary + '50' }}
                thumbColor={newPlayerAlerts ? colors.primary : colors.textTertiary}
              />
            }
          />
        </View>

        {/* Preferences Section */}
        <SectionHeader title="Preferences" />
        <View style={styles.section}>
          <SettingsRow
            icon="language-outline"
            iconColor={colors.primaryLight}
            label="Language"
            value="English"
            onPress={handleLanguage}
          />
        </View>

        {/* Support Section */}
        <SectionHeader title="Support" />
        <View style={styles.section}>
          <SettingsRow
            icon="help-circle-outline"
            iconColor={colors.textSecondary}
            label="Help"
            onPress={handleHelp}
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="trophy-outline"
            iconColor={colors.textSecondary}
            label="How Ranking Works"
            onPress={handleRankingInfo}
          />
        </View>

        {/* Legal Section */}
        <SectionHeader title="Legal" />
        <View style={styles.section}>
          <SettingsRow
            icon="document-text-outline"
            iconColor={colors.textTertiary}
            label="Terms of Use"
            onPress={handleTermsOfUse}
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="shield-checkmark-outline"
            iconColor={colors.textTertiary}
            label="Privacy Policy"
            onPress={handlePrivacyPolicy}
          />
        </View>

        {/* Danger Zone */}
        <SectionHeader title="Account Actions" />
        <View style={styles.section}>
          <SettingsRow
            icon="log-out-outline"
            iconColor={colors.error}
            label="Log Out"
            onPress={handleLogout}
            showChevron={false}
            destructive
          />
          <View style={styles.divider} />
          <SettingsRow
            icon="trash-outline"
            iconColor={colors.error}
            label="Delete Account"
            onPress={handleDeleteAccount}
            showChevron={false}
            destructive
          />
        </View>

        {/* App Version */}
        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>PadelTime v1.0.0</Text>
          <Text style={styles.versionSubtext}>Made with love for padel players</Text>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h3,
    color: colors.text,
  },
  headerSpacer: {
    width: 40,
  },
  sectionHeader: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    marginHorizontal: spacing.lg,
  },
  section: {
    backgroundColor: colors.backgroundSecondary,
    marginHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
  },
  settingsIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  settingsContent: {
    flex: 1,
  },
  settingsLabel: {
    ...typography.body,
    color: colors.text,
  },
  settingsValue: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: 2,
  },
  destructiveText: {
    color: colors.error,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginLeft: spacing.md + 36 + spacing.md,
  },
  versionContainer: {
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  versionText: {
    ...typography.bodySmall,
    color: colors.textTertiary,
  },
  versionSubtext: {
    ...typography.caption,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
