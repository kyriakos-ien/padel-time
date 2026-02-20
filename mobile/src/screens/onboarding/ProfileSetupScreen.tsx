import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    SafeAreaView,
    TouchableOpacity,
    Pressable,
    ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
    FadeInDown,
    FadeInUp,
    FadeIn,
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withTiming,
    Easing,
} from 'react-native-reanimated';
import { Button, Input } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { Gender } from '../../services/api/types';
import { useOnboarding } from '../../contexts';

interface ProfileSetupScreenProps {
    navigation: any;
}

const genderOptions: { value: Gender; label: string; icon: string }[] = [
    { value: 'MALE', label: 'Male', icon: 'male' },
    { value: 'FEMALE', label: 'Female', icon: 'female' },
];

export const ProfileSetupScreen: React.FC<ProfileSetupScreenProps> = ({
    navigation,
}) => {
    const { data: onboardingData, setProfile } = useOnboarding();

    // Pre-fill from social auth if available
    const [firstName, setFirstName] = useState(onboardingData.firstName || '');
    const [lastName, setLastName] = useState(onboardingData.lastName || '');
    const [gender, setGender] = useState<Gender | null>(onboardingData.gender);
    const progressWidth = useSharedValue(0);

    // Progress: 40% for social auth, 35% for email
    const progress = onboardingData.authProvider === 'email' ? 35 : 50;

    useEffect(() => {
        progressWidth.value = withTiming(progress, {
            duration: 600,
            easing: Easing.out(Easing.cubic),
        });
    }, []);

    const progressAnimatedStyle = useAnimatedStyle(() => ({
        width: `${progressWidth.value}%`,
    }));

    const handleContinue = () => {
        if (gender) {
            // Save to context
            setProfile(firstName.trim(), lastName.trim(), gender);
            // Navigate to SkillLevel (next step in new flow)
            navigation.navigate('SkillLevel');
        }
    };

    const isValid = firstName.trim().length > 0 && lastName.trim().length > 0 && gender !== null;

    return (
        <SafeAreaView style={styles.container}>
            <Animated.View entering={FadeIn.duration(300)} style={styles.header}>
                <TouchableOpacity
                    onPress={() => navigation.goBack()}
                    style={styles.backButton}
                >
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.progressContainer}>
                    <View style={styles.progressBar}>
                        <Animated.View style={[styles.progressFill, progressAnimatedStyle]} />
                    </View>
                </View>
            </Animated.View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Animated.Text
                    entering={FadeInDown.delay(100).duration(400).springify()}
                    style={styles.title}
                >
                    Tell us about yourself
                </Animated.Text>
                <Animated.Text
                    entering={FadeInDown.delay(200).duration(400).springify()}
                    style={styles.subtitle}
                >
                    This helps us personalize your experience
                </Animated.Text>

                <Animated.View entering={FadeInDown.delay(300).duration(400).springify()}>
                    <Input
                        label="First Name"
                        placeholder="Enter your first name"
                        value={firstName}
                        onChangeText={setFirstName}
                        autoCapitalize="words"
                        leftIcon={
                            <Ionicons name="person-outline" size={20} color={colors.textTertiary} />
                        }
                    />
                </Animated.View>

                <Animated.View entering={FadeInDown.delay(350).duration(400).springify()}>
                    <Input
                        label="Last Name"
                        placeholder="Enter your last name"
                        value={lastName}
                        onChangeText={setLastName}
                        autoCapitalize="words"
                        leftIcon={
                            <Ionicons name="person-outline" size={20} color={colors.textTertiary} />
                        }
                    />
                </Animated.View>

                <Animated.View entering={FadeInDown.delay(400).duration(400).springify()}>
                    <Text style={styles.genderLabel}>Gender</Text>
                    <Text style={styles.genderHint}>Required for match balancing</Text>
                    <View style={styles.genderContainer}>
                        {genderOptions.map((option) => (
                            <GenderOption
                                key={option.value}
                                label={option.label}
                                icon={option.icon as keyof typeof Ionicons.glyphMap}
                                selected={gender === option.value}
                                onPress={() => setGender(option.value)}
                            />
                        ))}
                    </View>
                </Animated.View>
            </ScrollView>

            <Animated.View
                entering={FadeInUp.delay(500).duration(400).springify()}
                style={styles.footer}
            >
                <Button
                    title="Continue"
                    onPress={handleContinue}
                    size="large"
                    style={styles.button}
                    disabled={!isValid}
                />
            </Animated.View>
        </SafeAreaView>
    );
};

interface GenderOptionProps {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    selected: boolean;
    onPress: () => void;
}

const GenderOption: React.FC<GenderOptionProps> = ({
    label,
    icon,
    selected,
    onPress,
}) => {
    const scale = useSharedValue(1);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const handlePressIn = () => {
        scale.value = withSpring(0.95);
    };

    const handlePressOut = () => {
        scale.value = withSpring(1);
    };

    return (
        <Pressable
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={styles.genderOptionPressable}
        >
            <Animated.View
                style={[
                    styles.genderOption,
                    selected && styles.genderOptionSelected,
                    animatedStyle,
                ]}
            >
                <Ionicons
                    name={icon}
                    size={28}
                    color={selected ? colors.primary : colors.textSecondary}
                />
                <Text
                    style={[
                        styles.genderOptionLabel,
                        selected && styles.genderOptionLabelSelected,
                    ]}
                >
                    {label}
                </Text>
            </Animated.View>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    header: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressContainer: {
        flex: 1,
        marginLeft: spacing.md,
        marginRight: spacing.xl + spacing.md,
    },
    progressBar: {
        height: 4,
        backgroundColor: colors.backgroundTertiary,
        borderRadius: 2,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: colors.primary,
        borderRadius: 2,
    },
    content: {
        flex: 1,
        paddingHorizontal: spacing.lg,
    },
    title: {
        ...typography.h2,
        color: colors.text,
        marginBottom: spacing.sm,
    },
    subtitle: {
        ...typography.body,
        color: colors.textSecondary,
        marginBottom: spacing.xl,
    },
    genderLabel: {
        ...typography.bodySmall,
        fontWeight: '600',
        color: colors.text,
        marginBottom: spacing.xs,
        marginTop: spacing.sm,
    },
    genderHint: {
        ...typography.caption,
        color: colors.textSecondary,
        marginBottom: spacing.md,
    },
    genderContainer: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    genderOptionPressable: {
        flex: 1,
    },
    genderOption: {
        flex: 1,
        padding: spacing.lg,
        borderRadius: borderRadius.md,
        borderWidth: 1.5,
        borderColor: colors.border,
        backgroundColor: colors.background,
        alignItems: 'center',
        gap: spacing.sm,
    },
    genderOptionSelected: {
        borderColor: colors.primary,
        backgroundColor: colors.primaryLight + '10',
    },
    genderOptionLabel: {
        ...typography.body,
        fontWeight: '600',
        color: colors.textSecondary,
    },
    genderOptionLabelSelected: {
        color: colors.primary,
    },
    footer: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.xl,
    },
    button: {
        width: '100%',
    },
});
