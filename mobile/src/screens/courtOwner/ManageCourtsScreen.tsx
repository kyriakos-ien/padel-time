import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, Badge } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { useClubOwner } from '../../contexts/ClubOwnerContext';
import { clubOwnerApi, getErrorMessage } from '../../services/api';
import type { ClubOwnerCourt } from '../../services/api/clubOwner';

interface ManageCourtsScreenProps {
  navigation: any;
}

export const ManageCourtsScreen: React.FC<ManageCourtsScreenProps> = ({
  navigation,
}) => {
  const { clubId, loading: clubLoading } = useClubOwner();
  const [courts, setCourts] = useState<ClubOwnerCourt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCourtName, setNewCourtName] = useState('');
  const [newCourtType, setNewCourtType] = useState<'INDOOR' | 'OUTDOOR'>('INDOOR');
  const [newCourtSport, setNewCourtSport] = useState<'PADEL' | 'TENNIS'>('PADEL');
  const [creating, setCreating] = useState(false);

  const fetchCourts = useCallback(async (signal?: AbortSignal) => {
    if (!clubId) return;
    try {
      const data = await clubOwnerApi.getCourts(clubId, { signal });
      setCourts(data);
      setError(null);
    } catch (err: any) {
      if (err?.name === 'CanceledError' || signal?.aborted) return;
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clubId]);

  useEffect(() => {
    if (!clubId) return;
    const controller = new AbortController();
    setLoading(true);
    fetchCourts(controller.signal);
    return () => controller.abort();
  }, [clubId, fetchCourts]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    fetchCourts();
  }, [fetchCourts]);

  const handleToggleActive = async (court: ClubOwnerCourt) => {
    if (!clubId) return;
    const newActive = !court.is_active;
    try {
      const updated = await clubOwnerApi.updateCourt(clubId, court.id, { is_active: newActive });
      setCourts(prev => prev.map(c => c.id === court.id ? updated : c));
    } catch (err: any) {
      Alert.alert('Error', getErrorMessage(err));
    }
  };

  const handleCreateCourt = async () => {
    if (!clubId || !newCourtName.trim()) return;
    setCreating(true);
    try {
      const court = await clubOwnerApi.createCourt(clubId, {
        name: newCourtName.trim(),
        type: newCourtType,
        sport: newCourtSport,
      });
      setCourts(prev => [...prev, court]);
      setShowAddModal(false);
      setNewCourtName('');
    } catch (err: any) {
      Alert.alert('Error', getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteCourt = (court: ClubOwnerCourt) => {
    if (!clubId) return;
    Alert.alert(
      'Delete Court',
      `Are you sure you want to delete "${court.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await clubOwnerApi.deleteCourt(clubId, court.id);
              setCourts(prev => prev.filter(c => c.id !== court.id));
            } catch (err: any) {
              Alert.alert('Error', getErrorMessage(err));
            }
          },
        },
      ]
    );
  };

  if (clubLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!clubId) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>No club found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const activeCourts = courts.filter(c => c.is_active);
  const inactiveCourts = courts.filter(c => !c.is_active);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Manage Courts</Text>
        <TouchableOpacity style={styles.addButton} onPress={() => setShowAddModal(true)}>
          <Ionicons name="add" size={24} color={colors.textInverse} />
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error && courts.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.textTertiary} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={handleRefresh}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        >
          {/* Summary */}
          <View style={styles.summary}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{courts.length}</Text>
              <Text style={styles.summaryLabel}>Total Courts</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{activeCourts.length}</Text>
              <Text style={styles.summaryLabel}>Active</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryItem}>
              <Text style={styles.summaryValue}>{inactiveCourts.length}</Text>
              <Text style={styles.summaryLabel}>Inactive</Text>
            </View>
          </View>

          {courts.map((court) => (
            <Card key={court.id} style={styles.courtCard}>
              <View style={styles.courtHeader}>
                <View style={styles.courtIcon}>
                  <Ionicons
                    name={court.sport === 'PADEL' ? 'tennisball' : 'tennisball-outline'}
                    size={24}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.courtInfo}>
                  <View style={styles.courtNameRow}>
                    <Text style={styles.courtName}>{court.name}</Text>
                    <Badge
                      label={court.sport === 'PADEL' ? 'Padel' : 'Tennis'}
                      variant={court.sport === 'PADEL' ? 'success' : 'warning'}
                      size="small"
                    />
                    <Badge
                      label={court.type === 'INDOOR' ? 'Indoor' : 'Outdoor'}
                      variant={court.type === 'INDOOR' ? 'primary' : 'default'}
                      size="small"
                    />
                  </View>
                </View>
                <View
                  style={[
                    styles.statusIndicator,
                    court.is_active ? styles.statusActive : styles.statusInactive,
                  ]}
                />
              </View>

              <View style={styles.courtActions}>
                <Text style={[styles.statusLabel, { color: court.is_active ? colors.success : colors.textTertiary }]}>
                  {court.is_active ? 'Active' : 'Inactive'}
                </Text>
                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleToggleActive(court)}
                  >
                    <Ionicons
                      name={court.is_active ? 'pause-outline' : 'play-outline'}
                      size={20}
                      color={court.is_active ? colors.warning : colors.success}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDeleteCourt(court)}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.error} />
                  </TouchableOpacity>
                </View>
              </View>
            </Card>
          ))}

          {/* Add Court Card */}
          <TouchableOpacity style={styles.addCourtCard} onPress={() => setShowAddModal(true)}>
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
      )}

      {/* Add Court Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add New Court</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Court Name</Text>
            <TextInput
              style={styles.input}
              value={newCourtName}
              onChangeText={setNewCourtName}
              placeholder="e.g., Court 5"
              placeholderTextColor={colors.textTertiary}
            />

            <Text style={styles.inputLabel}>Type</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleButton, newCourtType === 'INDOOR' && styles.toggleActive]}
                onPress={() => setNewCourtType('INDOOR')}
              >
                <Text style={[styles.toggleText, newCourtType === 'INDOOR' && styles.toggleTextActive]}>Indoor</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, newCourtType === 'OUTDOOR' && styles.toggleActive]}
                onPress={() => setNewCourtType('OUTDOOR')}
              >
                <Text style={[styles.toggleText, newCourtType === 'OUTDOOR' && styles.toggleTextActive]}>Outdoor</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.inputLabel}>Sport</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleButton, newCourtSport === 'PADEL' && styles.toggleActive]}
                onPress={() => setNewCourtSport('PADEL')}
              >
                <Text style={[styles.toggleText, newCourtSport === 'PADEL' && styles.toggleTextActive]}>Padel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, newCourtSport === 'TENNIS' && styles.toggleActive]}
                onPress={() => setNewCourtSport('TENNIS')}
              >
                <Text style={[styles.toggleText, newCourtSport === 'TENNIS' && styles.toggleTextActive]}>Tennis</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.createButton, (!newCourtName.trim() || creating) && styles.createButtonDisabled]}
              onPress={handleCreateCourt}
              disabled={!newCourtName.trim() || creating}
            >
              {creating ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <Text style={styles.createButtonText}>Create Court</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: spacing.lg,
  },
  errorText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary,
  },
  retryText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textInverse,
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
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  courtIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryLight + '15',
    alignItems: 'center',
    justifyContent: 'center',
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
    flexWrap: 'wrap',
  },
  courtName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  statusActive: {
    backgroundColor: colors.success,
  },
  statusInactive: {
    backgroundColor: colors.textTertiary,
  },
  courtActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  statusLabel: {
    ...typography.bodySmall,
    fontWeight: '500',
  },
  actionButtons: {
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
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text,
  },
  inputLabel: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  input: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...typography.body,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  toggleActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  toggleText: {
    ...typography.body,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  toggleTextActive: {
    color: colors.textInverse,
  },
  createButton: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  createButtonDisabled: {
    opacity: 0.5,
  },
  createButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textInverse,
  },
});
