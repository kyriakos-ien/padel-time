import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useClubOwner } from '../../contexts/ClubOwnerContext';
import { useAuth } from '../../contexts/AuthContext';

interface SettingsScreenProps {
  navigation: any;
}

const menuSections = [
  {
    title: 'Venue Settings',
    items: [
      { icon: 'storefront-outline', label: 'Venue Information', screen: 'VenueInfo' },
      { icon: 'time-outline', label: 'Opening Hours', screen: 'OpeningHours' },
      { icon: 'pricetag-outline', label: 'Pricing', screen: 'Pricing' },
      { icon: 'images-outline', label: 'Photos', screen: 'Photos' },
    ],
  },
  {
    title: 'Booking Settings',
    items: [
      { icon: 'calendar-outline', label: 'Booking Rules', screen: 'BookingRules' },
      { icon: 'card-outline', label: 'Payment Methods', screen: 'PaymentMethods' },
      { icon: 'receipt-outline', label: 'Cancellation Policy', screen: 'CancellationPolicy' },
    ],
  },
  {
    title: 'Notifications',
    items: [
      { icon: 'notifications-outline', label: 'Notification Preferences', screen: 'Notifications' },
      { icon: 'mail-outline', label: 'Email Settings', screen: 'EmailSettings' },
    ],
  },
  {
    title: 'Support',
    items: [
      { icon: 'help-circle-outline', label: 'Help Center', screen: 'Help' },
      { icon: 'chatbubble-outline', label: 'Contact Support', screen: 'Support' },
      { icon: 'document-text-outline', label: 'Terms & Conditions', screen: 'Terms' },
    ],
  },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ navigation }) => {
  const { club, loading, refetchClub } = useClubOwner();
  const { logout } = useAuth();

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const handleMenuPress = () => {
    Alert.alert('Coming Soon', 'This feature is not available yet.');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={refetchClub} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
        </View>

        {/* Venue Profile */}
        <Card style={styles.profileCard} onPress={handleMenuPress}>
          <View style={styles.profileRow}>
            <View style={styles.venueAvatar}>
              <Ionicons name="business" size={32} color={colors.primary} />
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.venueName}>{club?.name || 'Your Club'}</Text>
              <Text style={styles.venueEmail}>{club?.email || 'No email set'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
          </View>
        </Card>

        {/* Quick Settings */}
        <Card style={styles.quickSettings}>
          <View style={styles.quickSettingRow}>
            <View style={styles.quickSettingInfo}>
              <Ionicons name="globe-outline" size={22} color={colors.text} />
              <Text style={styles.quickSettingLabel}>Online Booking</Text>
            </View>
            <Switch
              value={true}
              onValueChange={() => {}}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={colors.background}
            />
          </View>
          <View style={styles.quickSettingDivider} />
          <View style={styles.quickSettingRow}>
            <View style={styles.quickSettingInfo}>
              <Ionicons name="notifications-outline" size={22} color={colors.text} />
              <Text style={styles.quickSettingLabel}>Push Notifications</Text>
            </View>
            <Switch
              value={true}
              onValueChange={() => {}}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={colors.background}
            />
          </View>
          <View style={styles.quickSettingDivider} />
          <View style={styles.quickSettingRow}>
            <View style={styles.quickSettingInfo}>
              <Ionicons name="flash-outline" size={22} color={colors.text} />
              <Text style={styles.quickSettingLabel}>Instant Booking</Text>
            </View>
            <Switch
              value={false}
              onValueChange={() => {}}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={colors.background}
            />
          </View>
        </Card>

        {/* Menu Sections */}
        {menuSections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Card style={styles.menuCard}>
              {section.items.map((item, index) => (
                <TouchableOpacity
                  key={item.label}
                  style={[
                    styles.menuItem,
                    index < section.items.length - 1 && styles.menuItemBorder,
                  ]}
                  onPress={handleMenuPress}
                >
                  <View style={styles.menuItemLeft}>
                    <Ionicons
                      name={item.icon as any}
                      size={22}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.menuItemLabel}>{item.label}</Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>
              ))}
            </Card>
          </View>
        ))}

        {/* Logout */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color={colors.error} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>PadelTime for Business v1.0.0</Text>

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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  profileCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  venueAvatar: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: colors.primaryLight + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  profileInfo: {
    flex: 1,
  },
  venueName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  venueEmail: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  quickSettings: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    padding: 0,
  },
  quickSettingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  quickSettingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  quickSettingLabel: {
    ...typography.body,
    color: colors.text,
  },
  quickSettingDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginHorizontal: spacing.md,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  menuCard: {
    marginHorizontal: spacing.lg,
    padding: 0,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  menuItemLabel: {
    ...typography.body,
    color: colors.text,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  logoutText: {
    ...typography.body,
    fontWeight: '500',
    color: colors.error,
  },
  version: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
