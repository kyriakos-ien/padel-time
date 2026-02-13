import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';

interface HelpScreenProps {
  navigation: any;
}

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQSection {
  title: string;
  icon: string;
  items: FAQItem[];
}

const faqData: FAQSection[] = [
  {
    title: 'Account',
    icon: 'person-circle',
    items: [
      {
        question: 'How do I update my profile?',
        answer: 'Go to Profile > Settings to update your name, email, and date of birth. You can also tap on your profile photo to change it.',
      },
      {
        question: 'How do I change my skill level?',
        answer: 'Your skill level is set during onboarding. Contact support if you need to adjust it based on your playing experience.',
      },
      {
        question: 'How do I delete my account?',
        answer: 'Go to Profile > Settings and scroll to the bottom to find the "Delete Account" option. This action is permanent.',
      },
    ],
  },
  {
    title: 'Bookings',
    icon: 'calendar',
    items: [
      {
        question: 'How do I book a court?',
        answer: 'Browse courts from the Courts tab, select a venue, choose an available time slot, and proceed to payment.',
      },
      {
        question: 'Can I cancel a booking?',
        answer: 'Yes, you can cancel a booking from the match details screen. Refund policies depend on how far in advance you cancel.',
      },
      {
        question: 'What is the refund policy?',
        answer: 'Full refunds are available for cancellations made 24+ hours before the match. Cancellations within 24 hours may receive partial or no refund.',
      },
    ],
  },
  {
    title: 'Payments',
    icon: 'card',
    items: [
      {
        question: 'What payment methods are accepted?',
        answer: 'We accept all major credit and debit cards. Apple Pay is also available on iOS devices.',
      },
      {
        question: 'How do I add a payment method?',
        answer: 'Payment methods are added during checkout. Your card details are securely stored for future bookings.',
      },
      {
        question: 'Where can I view my payment history?',
        answer: 'Payment history is available in Profile > Payment. You can see all your past transactions there.',
      },
    ],
  },
  {
    title: 'Matches',
    icon: 'tennisball',
    items: [
      {
        question: 'How do I join a match?',
        answer: 'Browse open matches from the Home or Find Players tab. Tap on a match to see details and join by selecting a team position.',
      },
      {
        question: 'How do I create a match?',
        answer: 'Book a court and select "Open Match" during the booking process. Other players can then join your match.',
      },
      {
        question: 'How do I submit match scores?',
        answer: 'After the match ends, the match creator can submit scores from the match details screen within 24 hours.',
      },
    ],
  },
];

const FAQItemComponent: React.FC<{ item: FAQItem }> = ({ item }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <TouchableOpacity
      style={styles.faqItem}
      onPress={() => setExpanded(!expanded)}
      activeOpacity={0.7}
    >
      <View style={styles.faqHeader}>
        <Text style={styles.faqQuestion}>{item.question}</Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.textSecondary}
        />
      </View>
      {expanded && (
        <Text style={styles.faqAnswer}>{item.answer}</Text>
      )}
    </TouchableOpacity>
  );
};

const FAQSectionComponent: React.FC<{ section: FAQSection }> = ({ section }) => {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Ionicons name={section.icon as any} size={22} color={colors.primary} />
        <Text style={styles.sectionTitle}>{section.title}</Text>
      </View>
      <View style={styles.sectionContent}>
        {section.items.map((item, index) => (
          <FAQItemComponent key={index} item={item} />
        ))}
      </View>
    </View>
  );
};

export const HelpScreen: React.FC<HelpScreenProps> = ({ navigation }) => {
  const handleContactSupport = () => {
    navigation.navigate('ContactSupport');
  };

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
        <Text style={styles.title}>FAQ</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Intro */}
        <View style={styles.intro}>
          <View style={styles.introIcon}>
            <Ionicons name="help-circle" size={48} color={colors.primary} />
          </View>
          <Text style={styles.introText}>
            Find answers to common questions below or contact our support team.
          </Text>
        </View>

        {/* FAQ Sections */}
        {faqData.map((section, index) => (
          <FAQSectionComponent key={index} section={section} />
        ))}

        {/* Contact Support */}
        <View style={styles.contactSection}>
          <Text style={styles.contactTitle}>Still need help?</Text>
          <Text style={styles.contactDescription}>
            Our support team is here to assist you with any questions or issues.
          </Text>
          <TouchableOpacity
            style={styles.contactButton}
            onPress={handleContactSupport}
            activeOpacity={0.8}
          >
            <Ionicons name="mail" size={20} color={colors.textInverse} />
            <Text style={styles.contactButtonText}>Contact Support</Text>
          </TouchableOpacity>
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
  scrollContent: {
    paddingHorizontal: spacing.lg,
  },
  intro: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  introIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primaryLight + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  introText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.body,
    fontWeight: '600',
    fontSize: 18,
    color: colors.text,
  },
  sectionContent: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  faqItem: {
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  faqQuestion: {
    ...typography.body,
    fontWeight: '500',
    color: colors.text,
    flex: 1,
    marginRight: spacing.sm,
  },
  faqAnswer: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  contactSection: {
    alignItems: 'center',
    padding: spacing.xl,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
    marginTop: spacing.md,
  },
  contactTitle: {
    ...typography.body,
    fontWeight: '600',
    fontSize: 18,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  contactDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  contactButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.md,
  },
  contactButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textInverse,
  },
  bottomPadding: {
    height: spacing.xxl,
  },
});
