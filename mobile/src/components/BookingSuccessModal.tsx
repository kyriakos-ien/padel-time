import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../constants/theme';
import { Button } from './Button';

interface BookingSuccessModalProps {
  visible: boolean;
  clubName: string;
  courtName: string;
  date: string;
  time: string;
  pricePaid: string;
  onGoHome: () => void;
  onViewBooking?: () => void;
}

export const BookingSuccessModal: React.FC<BookingSuccessModalProps> = ({
  visible,
  clubName,
  courtName,
  date,
  time,
  pricePaid,
  onGoHome,
  onViewBooking,
}) => {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onGoHome}
    >
      <View style={styles.overlay}>
        <View style={styles.content}>
          {/* Checkmark */}
          <Ionicons name="checkmark-circle" size={72} color={colors.success} />

          <Text style={styles.title}>Booking Confirmed!</Text>

          {/* Details Card */}
          <View style={styles.detailsCard}>
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.detailText}>{clubName}</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="tennisball-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.detailText}>{courtName}</Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.detailText}>{date} at {time}</Text>
            </View>
            <View style={styles.priceDivider} />
            <View style={styles.detailRow}>
              <Ionicons name="card-outline" size={18} color={colors.primary} />
              <Text style={styles.priceText}>{pricePaid} paid</Text>
            </View>
          </View>

          {/* Actions */}
          {onViewBooking && (
            <Button
              title="View Booking"
              onPress={onViewBooking}
              style={styles.viewButton}
            />
          )}
          <TouchableOpacity style={styles.homeButton} onPress={onGoHome}>
            <Text style={styles.homeButtonText}>Go Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  content: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  title: {
    ...typography.h2,
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  detailsCard: {
    width: '100%',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  detailText: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  priceDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  priceText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.primary,
    flex: 1,
  },
  viewButton: {
    width: '100%',
    marginBottom: spacing.sm,
  },
  homeButton: {
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  homeButtonText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
