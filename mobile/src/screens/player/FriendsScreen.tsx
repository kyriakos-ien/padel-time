import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, SkillBadge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface FriendsScreenProps {
  navigation: any;
}

const allFriends = [
  { id: '1', name: 'Carlos Martinez', skillLevel: 'intermediate' as const, online: true, matchesPlayed: 12 },
  { id: '2', name: 'Maria Lopez', skillLevel: 'advanced' as const, online: true, matchesPlayed: 8 },
  { id: '3', name: 'David Garcia', skillLevel: 'beginner' as const, online: false, matchesPlayed: 5 },
  { id: '4', name: 'Elena Rodriguez', skillLevel: 'intermediate' as const, online: false, matchesPlayed: 15 },
  { id: '5', name: 'Miguel Santos', skillLevel: 'professional' as const, online: true, matchesPlayed: 22 },
  { id: '6', name: 'Ana Fernandez', skillLevel: 'intermediate' as const, online: false, matchesPlayed: 9 },
  { id: '7', name: 'Pablo Ruiz', skillLevel: 'advanced' as const, online: true, matchesPlayed: 18 },
  { id: '8', name: 'Sofia Moreno', skillLevel: 'beginner' as const, online: false, matchesPlayed: 3 },
];

export const FriendsScreen: React.FC<FriendsScreenProps> = ({ navigation }) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFriends = allFriends.filter((friend) =>
    friend.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const onlineFriends = filteredFriends.filter((f) => f.online);
  const offlineFriends = filteredFriends.filter((f) => !f.online);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Friends</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search friends..."
            placeholderTextColor={colors.textTertiary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={colors.textTertiary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Online Friends */}
        {onlineFriends.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Online ({onlineFriends.length})
            </Text>
            {onlineFriends.map((friend) => (
              <TouchableOpacity key={friend.id} style={styles.friendCard}>
                <View style={styles.friendAvatarContainer}>
                  <Avatar name={friend.name} size="medium" />
                  <View style={styles.onlineIndicator} />
                </View>
                <View style={styles.friendInfo}>
                  <Text style={styles.friendName}>{friend.name}</Text>
                  <View style={styles.friendMeta}>
                    <SkillBadge level={friend.skillLevel} />
                    <Text style={styles.matchesText}>
                      {friend.matchesPlayed} matches together
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Offline Friends */}
        {offlineFriends.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Offline ({offlineFriends.length})
            </Text>
            {offlineFriends.map((friend) => (
              <TouchableOpacity key={friend.id} style={styles.friendCard}>
                <View style={styles.friendAvatarContainer}>
                  <Avatar name={friend.name} size="medium" />
                </View>
                <View style={styles.friendInfo}>
                  <Text style={[styles.friendName, styles.friendNameOffline]}>
                    {friend.name}
                  </Text>
                  <View style={styles.friendMeta}>
                    <SkillBadge level={friend.skillLevel} />
                    <Text style={styles.matchesText}>
                      {friend.matchesPlayed} matches together
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textTertiary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {filteredFriends.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={48} color={colors.textTertiary} />
            <Text style={styles.emptyStateTitle}>No friends found</Text>
            <Text style={styles.emptyStateText}>Add friends to see them here</Text>
          </View>
        )}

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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.h3,
    color: colors.text,
  },
  placeholder: {
    width: 40,
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  section: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  friendAvatarContainer: {
    position: 'relative',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.secondary,
    borderWidth: 2,
    borderColor: colors.backgroundSecondary,
  },
  friendInfo: {
    flex: 1,
    marginLeft: spacing.md,
  },
  friendName: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
    marginBottom: 4,
  },
  friendNameOffline: {
    color: colors.textSecondary,
  },
  friendMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  matchesText: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
  },
  emptyStateTitle: {
    ...typography.h3,
    color: colors.text,
    marginTop: spacing.md,
  },
  emptyStateText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
