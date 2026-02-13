import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';

// Padel court images for display
const PADEL_COURT_IMAGES = [
  'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/28/0e/dc/10/padel-courts.jpg?w=900&h=500&s=1',
  'https://cdn.prod.website-files.com/639778ab6f2e51ed2139df9a/67a332d3e877fbf6f80399c1_6602c529afcd4a8bc0f24bd4_club-de-padel-comprar-pistas-mejorset.webp',
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQSwB1MedNsh4NjgZ8s13EONynmzShnTw75lQ&s',
];
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge, Button } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface ManageCourtsScreenProps {
  navigation: any;
}

// Mock data
const courts = [
  {
    id: '1',
    name: 'Court 1',
    type: 'Indoor',
    sport: 'PADEL' as const,
    status: 'active',
    pricePerHour: 24,
    todayBookings: 8,
    rating: 4.8,
  },
  {
    id: '2',
    name: 'Court 2',
    type: 'Indoor',
    sport: 'PADEL' as const,
    status: 'active',
    pricePerHour: 24,
    todayBookings: 6,
    rating: 4.7,
  },
  {
    id: '3',
    name: 'Court 3',
    type: 'Outdoor',
    sport: 'TENNIS' as const,
    status: 'maintenance',
    pricePerHour: 20,
    todayBookings: 0,
    rating: 4.5,
  },
  {
    id: '4',
    name: 'Court 4',
    type: 'Outdoor',
    sport: 'PADEL' as const,
    status: 'active',
    pricePerHour: 20,
    todayBookings: 5,
    rating: 4.6,
  },
];

export const ManageCourtsScreen: React.FC<ManageCourtsScreenProps> = ({
  navigation,
}) => {
  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Manage Courts</Text>
        <TouchableOpacity style={styles.addButton}>
          <Ionicons name="add" size={24} color={colors.textInverse} />
        </TouchableOpacity>
      </View>

      {/* Summary */}
      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{courts.length}</Text>
          <Text style={styles.summaryLabel}>Total Courts</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {courts.filter((c) => c.status === 'active').length}
          </Text>
          <Text style={styles.summaryLabel}>Active</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {courts.filter((c) => c.status === 'maintenance').length}
          </Text>
          <Text style={styles.summaryLabel}>Maintenance</Text>
        </View>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {courts.map((court, index) => (
          <Card key={court.id} style={styles.courtCard} onPress={() => {}}>
            <View style={styles.courtHeader}>
              <Image
                source={{ uri: PADEL_COURT_IMAGES[index % PADEL_COURT_IMAGES.length] }}
                style={styles.courtImage}
                resizeMode="cover"
              />
              <View style={styles.courtInfo}>
                <View style={styles.courtNameRow}>
                  <Text style={styles.courtName}>{court.name}</Text>
                  <Badge
                    label={court.sport === 'PADEL' ? 'Padel' : 'Tennis'}
                    variant={court.sport === 'PADEL' ? 'success' : 'warning'}
                    size="small"
                  />
                  <Badge
                    label={court.type}
                    variant={court.type === 'Indoor' ? 'primary' : 'default'}
                    size="small"
                  />
                </View>
                <View style={styles.courtMeta}>
                  <View style={styles.courtRating}>
                    <Ionicons name="star" size={14} color="#FBBF24" />
                    <Text style={styles.ratingText}>{court.rating}</Text>
                  </View>
                  <Text style={styles.metaDivider}>|</Text>
                  <Text style={styles.priceText}>{court.pricePerHour}/hr</Text>
                </View>
              </View>
              <View
                style={[
                  styles.statusIndicator,
                  court.status === 'active'
                    ? styles.statusActive
                    : styles.statusMaintenance,
                ]}
              />
            </View>

            <View style={styles.courtStats}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{court.todayBookings}</Text>
                <Text style={styles.statLabel}>Today</Text>
              </View>
              <View style={styles.courtActions}>
                <TouchableOpacity style={styles.actionButton}>
                  <Ionicons name="create-outline" size={20} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionButton}>
                  <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionButton}>
                  <Ionicons
                    name="ellipsis-horizontal"
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        ))}

        {/* Add Court Card */}
        <TouchableOpacity style={styles.addCourtCard}>
          <View style={styles.addCourtIcon}>
            <Ionicons name="add" size={32} color={colors.primary} />
          </View>
          <Text style={styles.addCourtText}>Add New Court</Text>
          <Text style={styles.addCourtSubtext}>
            Expand your venue with additional courts
          </Text>
        </TouchableOpacity>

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
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    ...typography.h2,
    color: colors.text,
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: colors.border,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  courtCard: {
    marginBottom: spacing.md,
  },
  courtHeader: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  courtImage: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundTertiary,
    marginRight: spacing.md,
  },
  courtInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  courtNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  courtName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  courtMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  courtRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    ...typography.bodySmall,
    color: colors.text,
    fontWeight: '500',
  },
  metaDivider: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    marginHorizontal: spacing.sm,
  },
  priceText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '500',
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusActive: {
    backgroundColor: colors.success,
  },
  statusMaintenance: {
    backgroundColor: colors.warning,
  },
  courtStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  statValue: {
    ...typography.h3,
    color: colors.text,
  },
  statLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  courtActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCourtCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  addCourtIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryLight + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  addCourtText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  addCourtSubtext: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
