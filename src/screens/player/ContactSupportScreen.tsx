import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import * as MailComposer from 'expo-mail-composer';
import * as ImagePicker from 'expo-image-picker';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface ContactSupportScreenProps {
  navigation: any;
}

interface Category {
  id: string;
  label: string;
  icon: string;
}

const categories: Category[] = [
  { id: 'account', label: 'Account Issues', icon: 'person-circle' },
  { id: 'booking', label: 'Booking Problems', icon: 'calendar' },
  { id: 'payment', label: 'Payment Issues', icon: 'card' },
  { id: 'technical', label: 'Technical Issues', icon: 'bug' },
  { id: 'feature', label: 'Feature Request', icon: 'bulb' },
  { id: 'other', label: 'Other', icon: 'help-circle' },
];

const SUPPORT_EMAIL = 'support@padeltime.app';

export const ContactSupportScreen: React.FC<ContactSupportScreenProps> = ({ navigation }) => {
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  const handleSelectCategory = (category: Category) => {
    setSelectedCategory(category);
    setShowCategoryModal(false);
  };

  const handleAddAttachment = async () => {
    if (attachments.length >= 3) {
      Alert.alert('Limit Reached', 'You can attach up to 3 images.');
      return;
    }

    Alert.alert(
      'Add Attachment',
      'Choose an option',
      [
        {
          text: 'Take Photo',
          onPress: launchCamera,
        },
        {
          text: 'Choose from Gallery',
          onPress: launchGallery,
        },
        {
          text: 'Cancel',
          style: 'cancel',
        },
      ]
    );
  };

  const launchCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera permission is needed to take photos.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setAttachments([...attachments, result.assets[0].uri]);
    }
  };

  const launchGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Photo library permission is needed to select images.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setAttachments([...attachments, result.assets[0].uri]);
    }
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments(attachments.filter((_, i) => i !== index));
  };

  const handleSendEmail = async () => {
    if (!selectedCategory) {
      Alert.alert('Missing Category', 'Please select a category for your request.');
      return;
    }

    if (!subject.trim()) {
      Alert.alert('Missing Subject', 'Please enter a subject for your request.');
      return;
    }

    if (!message.trim()) {
      Alert.alert('Missing Message', 'Please describe your issue or request.');
      return;
    }

    const isAvailable = await MailComposer.isAvailableAsync();

    if (!isAvailable) {
      // Fallback: try opening mailto link or copy email
      const emailSubject = encodeURIComponent(`[${selectedCategory.label}] ${subject}`);
      const emailBody = encodeURIComponent(`Category: ${selectedCategory.label}\n\n${message}\n\n---\nSent from PadelTime App`);
      const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${emailSubject}&body=${emailBody}`;

      const canOpen = await Linking.canOpenURL(mailtoUrl);

      if (canOpen) {
        await Linking.openURL(mailtoUrl);
      } else {
        Alert.alert(
          'Email Not Available',
          'No email app is configured. Would you like to copy the support email address?',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Copy Email',
              onPress: async () => {
                await Clipboard.setStringAsync(SUPPORT_EMAIL);
                Alert.alert('Copied', `${SUPPORT_EMAIL} copied to clipboard`);
              }
            },
          ]
        );
      }
      return;
    }

    const emailSubject = `[${selectedCategory.label}] ${subject}`;
    const emailBody = `Category: ${selectedCategory.label}\n\n${message}\n\n---\nSent from PadelTime App`;

    try {
      await MailComposer.composeAsync({
        recipients: [SUPPORT_EMAIL],
        subject: emailSubject,
        body: emailBody,
        attachments: attachments,
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to open email composer. Please try again.');
    }
  };

  const isFormValid = selectedCategory && subject.trim() && message.trim();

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
        <Text style={styles.title}>Contact Support</Text>
        <View style={styles.placeholder} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Category Selector */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>Category *</Text>
            <TouchableOpacity
              style={styles.categorySelector}
              onPress={() => setShowCategoryModal(true)}
            >
              {selectedCategory ? (
                <View style={styles.selectedCategory}>
                  <Ionicons
                    name={selectedCategory.icon as any}
                    size={20}
                    color={colors.primary}
                  />
                  <Text style={styles.selectedCategoryText}>
                    {selectedCategory.label}
                  </Text>
                </View>
              ) : (
                <Text style={styles.placeholderText}>Select a category</Text>
              )}
              <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Subject Input */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>Subject *</Text>
            <TextInput
              style={styles.textInput}
              value={subject}
              onChangeText={setSubject}
              placeholder="Brief summary of your issue"
              placeholderTextColor={colors.textTertiary}
              maxLength={100}
            />
          </View>

          {/* Message Input */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>Message *</Text>
            <TextInput
              style={[styles.textInput, styles.messageInput]}
              value={message}
              onChangeText={setMessage}
              placeholder="Describe your issue or request in detail..."
              placeholderTextColor={colors.textTertiary}
              multiline
              textAlignVertical="top"
              maxLength={2000}
            />
            <Text style={styles.charCount}>{message.length}/2000</Text>
          </View>

          {/* Attachments */}
          <View style={styles.fieldContainer}>
            <Text style={styles.fieldLabel}>Attachments (Optional)</Text>
            <Text style={styles.fieldHint}>Add screenshots to help us understand your issue</Text>

            <View style={styles.attachmentsContainer}>
              {attachments.map((uri, index) => (
                <View key={index} style={styles.attachmentItem}>
                  <Image source={{ uri }} style={styles.attachmentImage} />
                  <TouchableOpacity
                    style={styles.removeAttachment}
                    onPress={() => handleRemoveAttachment(index)}
                  >
                    <Ionicons name="close-circle" size={24} color={colors.error} />
                  </TouchableOpacity>
                </View>
              ))}

              {attachments.length < 3 && (
                <TouchableOpacity
                  style={styles.addAttachmentButton}
                  onPress={handleAddAttachment}
                >
                  <Ionicons name="add" size={28} color={colors.primary} />
                  <Text style={styles.addAttachmentText}>Add</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, !isFormValid && styles.submitButtonDisabled]}
            onPress={handleSendEmail}
            disabled={!isFormValid}
          >
            <Ionicons name="send" size={20} color={colors.textInverse} />
            <Text style={styles.submitButtonText}>Send Email</Text>
          </TouchableOpacity>

          <Text style={styles.note}>
            This will open your email app with the message pre-filled. You can review and edit before sending.
          </Text>

          <View style={styles.bottomPadding} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Category Selection Modal */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.modalBackdrop}
            onPress={() => setShowCategoryModal(false)}
          />
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Category</Text>
            {categories.map((category) => (
              <TouchableOpacity
                key={category.id}
                style={[
                  styles.categoryOption,
                  selectedCategory?.id === category.id && styles.categoryOptionSelected,
                ]}
                onPress={() => handleSelectCategory(category)}
              >
                <Ionicons
                  name={category.icon as any}
                  size={22}
                  color={selectedCategory?.id === category.id ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.categoryOptionText,
                    selectedCategory?.id === category.id && styles.categoryOptionTextSelected,
                  ]}
                >
                  {category.label}
                </Text>
                {selectedCategory?.id === category.id && (
                  <Ionicons name="checkmark" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={() => setShowCategoryModal(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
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
  title: {
    ...typography.h3,
    color: colors.text,
  },
  placeholder: {
    width: 40,
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  fieldContainer: {
    marginBottom: spacing.lg,
  },
  fieldLabel: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  fieldHint: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  categorySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectedCategory: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  selectedCategoryText: {
    ...typography.body,
    color: colors.text,
  },
  placeholderText: {
    ...typography.body,
    color: colors.textTertiary,
  },
  textInput: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...typography.body,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.border,
  },
  messageInput: {
    minHeight: 150,
    paddingTop: spacing.md,
  },
  charCount: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'right',
    marginTop: spacing.xs,
  },
  attachmentsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  attachmentItem: {
    position: 'relative',
  },
  attachmentImage: {
    width: 80,
    height: 80,
    borderRadius: borderRadius.md,
  },
  removeAttachment: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: colors.background,
    borderRadius: 12,
  },
  addAttachmentButton: {
    width: 80,
    height: 80,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addAttachmentText: {
    ...typography.caption,
    color: colors.primary,
    marginTop: 2,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  submitButtonDisabled: {
    backgroundColor: colors.border,
  },
  submitButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textInverse,
  },
  note: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: colors.backgroundSecondary,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  modalTitle: {
    ...typography.h3,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  categoryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
  },
  categoryOptionSelected: {
    backgroundColor: colors.primaryLight + '20',
  },
  categoryOptionText: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  categoryOptionTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  modalCancelButton: {
    alignItems: 'center',
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  modalCancelText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
