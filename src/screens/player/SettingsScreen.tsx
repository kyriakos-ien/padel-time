import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { userApi } from '../../services/api';

interface SettingsScreenProps {
  navigation: any;
}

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
  loading?: boolean;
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
  loading = false,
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
      {loading ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <>
          {rightElement}
          {showChevron && !rightElement && (
            <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
          )}
        </>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} disabled={loading}>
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

// Edit Modal Component
interface EditModalProps {
  visible: boolean;
  title: string;
  value: string;
  onClose: () => void;
  onSave: (value: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}

const EditModal: React.FC<EditModalProps> = ({
  visible,
  title,
  value,
  onClose,
  onSave,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
}) => {
  const [inputValue, setInputValue] = useState(value);

  useEffect(() => {
    setInputValue(value);
  }, [value, visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>Edit {title}</Text>
          <TextInput
            style={styles.modalInput}
            value={inputValue}
            onChangeText={setInputValue}
            placeholder={placeholder || `Enter ${title.toLowerCase()}`}
            placeholderTextColor={colors.textTertiary}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoFocus
          />
          <View style={styles.modalButtons}>
            <TouchableOpacity style={styles.modalButtonCancel} onPress={onClose}>
              <Text style={styles.modalButtonCancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalButtonSave}
              onPress={() => {
                onSave(inputValue);
                onClose();
              }}
            >
              <Text style={styles.modalButtonSaveText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ navigation }) => {
  const { user, updateProfile, logout, refreshUser } = useAuth();

  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [savingField, setSavingField] = useState<string | null>(null);

  // Edit modal states
  const [editModal, setEditModal] = useState<{
    visible: boolean;
    field: string;
    title: string;
    value: string;
    keyboardType?: 'default' | 'email-address' | 'phone-pad';
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  }>({
    visible: false,
    field: '',
    title: '',
    value: '',
  });

  // Date picker state
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // Notification settings (local only for now)
  const [pushNotifications, setPushNotifications] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [matchReminders, setMatchReminders] = useState(true);
  const [newPlayerAlerts, setNewPlayerAlerts] = useState(false);

  // Load user data on mount
  useEffect(() => {
    if (!user) {
      refreshUser();
    }
  }, []);

  // Format date for display
  const formatDateForDisplay = (dateString: string | null): string => {
    if (!dateString) return 'Not set';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return 'Not set';
    }
  };

  // Format gender for display
  const formatGenderForDisplay = (gender: string | null | undefined): string => {
    if (!gender) return 'Not set';
    if (gender === 'MALE') return 'Male';
    if (gender === 'FEMALE') return 'Female';
    return gender;
  };

  // Handle field edit
  const handleEditField = (
    field: string,
    title: string,
    currentValue: string,
    keyboardType?: 'default' | 'email-address' | 'phone-pad',
    autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  ) => {
    setEditModal({
      visible: true,
      field,
      title,
      value: currentValue || '',
      keyboardType,
      autoCapitalize,
    });
  };

  // Handle save field
  const handleSaveField = async (value: string) => {
    const { field } = editModal;
    setSavingField(field);

    try {
      let updateData: Record<string, any> = {};

      if (field === 'name') {
        const parts = value.trim().split(' ');
        const firstName = parts[0] || '';
        const lastName = parts.slice(1).join(' ') || '';
        updateData = { first_name: firstName, last_name: lastName };
      } else if (field === 'email') {
        updateData = { email: value.trim() || null };
      }

      const result = await updateProfile(updateData);

      if (!result.success) {
        Alert.alert('Error', result.error || 'Failed to update profile');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update profile');
    } finally {
      setSavingField(null);
    }
  };

  // Handle date of birth change
  const handleDateChange = async (event: any, date?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }

    if (date) {
      setSelectedDate(date);

      if (Platform.OS === 'android') {
        // Save immediately on Android
        await saveDateOfBirth(date);
      }
    }
  };

  const handleDatePickerDone = async () => {
    setShowDatePicker(false);
    if (selectedDate) {
      await saveDateOfBirth(selectedDate);
    }
  };

  const saveDateOfBirth = async (date: Date) => {
    setSavingField('date_of_birth');
    try {
      // Format date in local timezone to avoid timezone conversion issues
      // Use local date components to ensure we get the date the user selected
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0'); // getMonth() returns 0-11
      const day = String(date.getDate()).padStart(2, '0');
      const dateString = `${year}-${month}-${day}`; // YYYY-MM-DD format
      
      console.log('Saving date of birth:', dateString); // Debug log
      
      const result = await updateProfile({ date_of_birth: dateString });

      if (!result.success) {
        Alert.alert('Error', result.error || 'Failed to update date of birth');
      } else {
        // Refresh user data to show updated value
        await refreshUser();
        Alert.alert('Success', 'Date of birth updated successfully');
      }
    } catch (error: any) {
      console.error('Error updating date of birth:', error);
      const errorMessage = error?.response?.data?.error?.message || error?.message || 'Failed to update date of birth';
      Alert.alert('Error', errorMessage);
    } finally {
      setSavingField(null);
    }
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
    navigation.navigate('Help');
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
          onPress: async () => {
            try {
              setIsLoading(true);
              await userApi.deleteAccount();
              await logout();
              navigation.reset({
                index: 0,
                routes: [{ name: 'Welcome' }],
              });
            } catch (error) {
              Alert.alert('Error', 'Failed to delete account. Please try again.');
            } finally {
              setIsLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.reset({
            index: 0,
            routes: [{ name: 'Welcome' }],
          });
        },
      },
    ]);
  };

  // Get display values from user
  const userName = user ? `${user.first_name} ${user.last_name}`.trim() : '';
  const userEmail = user?.email || 'Not set';
  const userPhone = user?.phone_number || 'Not set';
  const userDateOfBirth = formatDateForDisplay(user?.date_of_birth || null);

  // Get initial date for picker
  const getInitialDate = (): Date => {
    if (user?.date_of_birth) {
      return new Date(user.date_of_birth);
    }
    // Default to 25 years ago
    const date = new Date();
    date.setFullYear(date.getFullYear() - 25);
    return date;
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Account Section */}
          <SectionHeader title="Account" />
          <View style={styles.section}>
            <SettingsRow
              icon="person-outline"
              iconColor={colors.primary}
              label="Name"
              value={userName || 'Not set'}
              onPress={() => handleEditField('name', 'Name', userName)}
              loading={savingField === 'name'}
            />
            <View style={styles.divider} />
            <SettingsRow
              icon="mail-outline"
              iconColor={colors.primary}
              label="Email"
              value={userEmail}
              onPress={() =>
                handleEditField('email', 'Email', user?.email || '', 'email-address', 'none')
              }
              loading={savingField === 'email'}
            />
            <View style={styles.divider} />
            <SettingsRow
              icon="call-outline"
              iconColor={colors.primary}
              label="Phone"
              value={userPhone}
              showChevron={false}
            />
            <View style={styles.divider} />
            <SettingsRow
              icon="calendar-outline"
              iconColor={colors.primary}
              label="Date of Birth"
              value={userDateOfBirth}
              onPress={() => {
                setSelectedDate(getInitialDate());
                setShowDatePicker(true);
              }}
              loading={savingField === 'date_of_birth'}
            />
            <View style={styles.divider} />
            <SettingsRow
              icon="male-female-outline"
              iconColor={colors.primary}
              label="Gender"
              value={formatGenderForDisplay(user?.gender)}
              showChevron={false}
            />
          </View>

          {/* Payment Section */}
          <SectionHeader title="Payment" />
          <View style={styles.section}>
            <SettingsRow
              icon="card-outline"
              iconColor={colors.secondary}
              label="Payment Methods"
              value="Manage cards"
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
      )}

      {/* Edit Modal */}
      <EditModal
        visible={editModal.visible}
        title={editModal.title}
        value={editModal.value}
        onClose={() => setEditModal((prev) => ({ ...prev, visible: false }))}
        onSave={handleSaveField}
        keyboardType={editModal.keyboardType}
        autoCapitalize={editModal.autoCapitalize}
      />

      {/* Date Picker Modal for iOS */}
      {Platform.OS === 'ios' && showDatePicker && (
        <Modal visible={showDatePicker} transparent animationType="slide">
          <View style={styles.datePickerOverlay}>
            <View style={styles.datePickerContainer}>
              <View style={styles.datePickerHeader}>
                <TouchableOpacity onPress={() => setShowDatePicker(false)}>
                  <Text style={styles.datePickerCancel}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.datePickerTitle}>Date of Birth</Text>
                <TouchableOpacity onPress={handleDatePickerDone}>
                  <Text style={styles.datePickerDone}>Done</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={selectedDate || getInitialDate()}
                mode="date"
                display="spinner"
                onChange={handleDateChange}
                maximumDate={new Date()}
                minimumDate={new Date(1920, 0, 1)}
                textColor={colors.text}
              />
            </View>
          </View>
        </Modal>
      )}

      {/* Date Picker for Android */}
      {Platform.OS === 'android' && showDatePicker && (
        <DateTimePicker
          value={selectedDate || getInitialDate()}
          mode="date"
          display="default"
          onChange={handleDateChange}
          maximumDate={new Date()}
          minimumDate={new Date(1920, 0, 1)}
        />
      )}

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalContent: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...typography.body,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  modalButtonCancel: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  modalButtonCancelText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  modalButtonSave: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
  },
  modalButtonSaveText: {
    ...typography.body,
    color: colors.background,
    fontWeight: '600',
  },
  // Date picker styles
  datePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  datePickerContainer: {
    backgroundColor: colors.backgroundSecondary,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    paddingBottom: spacing.xl,
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  datePickerTitle: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  datePickerCancel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  datePickerDone: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '600',
  },
});
