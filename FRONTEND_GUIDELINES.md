# PadelTime - Frontend Guidelines

This document defines the complete design system and frontend patterns.

---

## Design System

### Color Palette

```typescript
// mobile/src/constants/theme.ts

colors = {
  // Primary - Brand blue
  primary: '#2563EB',
  primaryLight: '#3B82F6',
  primaryDark: '#1D4ED8',

  // Secondary - Success green
  secondary: '#10B981',
  secondaryLight: '#34D399',

  // Backgrounds
  background: '#FFFFFF',
  backgroundSecondary: '#F8FAFC',
  backgroundTertiary: '#F1F5F9',

  // Text
  text: '#1E293B',
  textSecondary: '#64748B',
  textTertiary: '#94A3B8',
  textInverse: '#FFFFFF',

  // Semantic
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',

  // UI Elements
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  card: '#FFFFFF',
  shadow: '#000000',
}
```

#### Usage Guidelines
- **Primary blue** (`#2563EB`): CTAs, active states, links, selected items
- **Secondary green** (`#10B981`): Success states, positive actions, confirmations
- **Background secondary** (`#F8FAFC`): Input fields, inactive cards, section backgrounds
- **Text secondary** (`#64748B`): Labels, placeholders, secondary information
- **Error red** (`#EF4444`): Error messages, destructive actions, validation errors

---

### Spacing Scale

```typescript
spacing = {
  xs: 4,    // Tight spacing, icon gaps
  sm: 8,    // Small gaps, compact lists
  md: 16,   // Default padding, section gaps
  lg: 24,   // Large sections, card padding
  xl: 32,   // Screen padding, major sections
  xxl: 48,  // Hero sections, large gaps
}
```

#### Usage Guidelines
- **xs (4)**: Between icon and text, tight button padding
- **sm (8)**: List item gaps, chip margins
- **md (16)**: Card padding, section margins, default spacing
- **lg (24)**: Between major sections, card content padding
- **xl (32)**: Screen horizontal padding, header margins
- **xxl (48)**: Between screen sections, bottom sheet padding

---

### Border Radius Scale

```typescript
borderRadius = {
  sm: 8,      // Small chips, badges
  md: 12,     // Inputs, small buttons
  lg: 16,     // Cards, large buttons
  xl: 24,     // Bottom sheets, modals
  full: 9999, // Pills, avatars, circular
}
```

---

### Typography System

```typescript
typography = {
  h1: {
    fontSize: 32,
    fontWeight: '700',
    lineHeight: 40,
  },
  h2: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 32,
  },
  h3: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 28,
  },
  body: {
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
  },
  bodySmall: {
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
  },
  button: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
  },
}
```

#### Usage Guidelines
- **h1**: Screen titles, hero text
- **h2**: Section headers, modal titles
- **h3**: Card titles, subsection headers
- **body**: Default text, descriptions, paragraphs
- **bodySmall**: Secondary text, timestamps, metadata
- **caption**: Labels, hints, fine print
- **button**: Button text, CTA labels

---

## Components

### Button

**File**: `mobile/src/components/Button.tsx`

```typescript
interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  icon?: React.ReactNode;
}
```

#### Variants

| Variant | Background | Text | Border |
|---------|------------|------|--------|
| primary | `#2563EB` | white | none |
| secondary | `#10B981` | white | none |
| outline | transparent | `#2563EB` | `#2563EB` |
| ghost | transparent | `#2563EB` | none |

#### Sizes

| Size | Vertical Padding | Horizontal Padding |
|------|------------------|-------------------|
| small | 8 | 16 |
| medium | 16 | 24 |
| large | 24 | 32 |

#### States
- **disabled**: 50% opacity, non-interactive
- **loading**: Shows ActivityIndicator, disabled interaction

---

### Card

**File**: `mobile/src/components/Card.tsx`

```typescript
interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  variant?: 'elevated' | 'outlined' | 'filled';
}
```

#### Variants

| Variant | Background | Border | Shadow |
|---------|------------|--------|--------|
| elevated | white | none | shadowOpacity: 0.08, elevation: 3 |
| outlined | white | 1px `#E2E8F0` | none |
| filled | `#F8FAFC` | none | none |

#### Base Styles
- Border radius: 16 (lg)
- Padding: 16 (md)

---

### Badge

**File**: `mobile/src/components/Badge.tsx`

```typescript
interface BadgeProps {
  label: string;
  variant?: 'default' | 'success' | 'warning' | 'error' | 'primary';
  size?: 'small' | 'medium';
}
```

#### Variant Colors

| Variant | Background | Text |
|---------|------------|------|
| default | `#F1F5F9` | `#64748B` |
| success | `#DCFCE7` | `#166534` |
| warning | `#FEF3C7` | `#92400E` |
| error | `#FEE2E2` | `#991B1B` |
| primary | `rgba(37,99,235,0.2)` | `#2563EB` |

#### Skill Level Badges

| Level | Background | Text |
|-------|------------|------|
| beginner | `#DCFCE7` | `#166534` |
| intermediate | `#FEF3C7` | `#92400E` |
| advanced | `#DBEAFE` | `#1E40AF` |
| professional | `#F3E8FF` | `#6B21A8` |

---

### Input

**File**: `mobile/src/components/Input.tsx`

```typescript
interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerStyle?: ViewStyle;
}
```

#### Styles
- Background: `#F8FAFC`
- Border: 1px `#E2E8F0`
- Border radius: 12 (md)
- Padding: 16 horizontal, 16 vertical
- Placeholder color: `#94A3B8`
- Error border: `#EF4444`

---

### Avatar

**File**: `mobile/src/components/Avatar.tsx`

```typescript
interface AvatarProps {
  source?: string;
  name?: string;
  size?: 'small' | 'medium' | 'large' | 'xlarge';
}
```

#### Sizes

| Size | Diameter | Font Size |
|------|----------|-----------|
| small | 32 | 12 |
| medium | 48 | 18 |
| large | 64 | 24 |
| xlarge | 96 | 36 |

#### Display Logic
1. If `source` provided: Show image
2. If `name` provided: Show initials (first 2 chars)
3. Default: Gray background with person icon

---

### Section

**File**: `mobile/src/components/Section.tsx`

```typescript
interface SectionProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}
```

#### Structure
```
[Title]                    [Action Button >]
[Children content...]
```

- Title uses h3 typography
- Action shows label + chevron icon
- Bottom margin: 24 (lg)

---

## Layout Patterns

### Screen Structure

```tsx
<SafeAreaView style={styles.container}>
  <View style={styles.header}>
    {/* Back button, title, actions */}
  </View>
  <ScrollView style={styles.content}>
    {/* Screen content */}
  </ScrollView>
</SafeAreaView>
```

#### Standard Styles
```typescript
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.xl, // 32
    paddingVertical: spacing.md,   // 16
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.xl, // 32
  },
});
```

### Tab Bar

```typescript
tabBarStyle: {
  height: 88,
  paddingBottom: 28,
  backgroundColor: colors.background,
  borderTopWidth: 1,
  borderTopColor: colors.border,
}

tabBarActiveTintColor: colors.primary,    // #2563EB
tabBarInactiveTintColor: colors.textSecondary, // #64748B
```

### Modal Screens

```typescript
screenOptions: {
  presentation: 'modal',
  animation: 'slide_from_bottom',
  animationDuration: 350,
  gestureEnabled: true,
  gestureDirection: 'vertical',
}
```

---

## Icons

### Library
Using `@expo/vector-icons` with **Ionicons** family.

### Common Icons

| Purpose | Focused | Unfocused |
|---------|---------|-----------|
| Home | home | home-outline |
| Players | people | people-outline |
| Courts | tennisball | tennisball-outline |
| Ranking | trophy | trophy-outline |
| Profile | person | person-outline |
| Settings | settings | settings-outline |
| Calendar | calendar | calendar-outline |
| Dashboard | grid | grid-outline |
| Back | chevron-back | - |
| Forward | chevron-forward | - |
| Close | close | - |
| Add | add | - |
| Check | checkmark | checkmark-circle |

### Icon Sizing

| Context | Size |
|---------|------|
| Tab bar | 24 |
| Header action | 24 |
| Button icon | 20 |
| List item | 20 |
| Badge/chip | 16 |

---

## Animations

### Transition Durations

| Animation | Duration |
|-----------|----------|
| Fade | 400ms |
| Slide | 300-350ms |
| Tab switch | instant |
| Button press | 100ms |

### Animation Library
Using `react-native-reanimated` for complex animations.

### Common Patterns
```typescript
// Fade in
withTiming(1, { duration: 400 })

// Slide from bottom
withSpring(0, { damping: 15, stiffness: 150 })

// Button scale on press
withTiming(0.95, { duration: 100 })
```

---

## Forms

### Validation
- Show error messages below inputs
- Red border on invalid fields
- Disable submit until form valid

### Input Patterns
```tsx
<Input
  label="Phone Number"
  placeholder="+30 6XX XXX XXXX"
  keyboardType="phone-pad"
  error={errors.phone}
  leftIcon={<Ionicons name="call-outline" />}
/>
```

### Date/Time Pickers
Using `@react-native-community/datetimepicker`:
- iOS: Inline spinner
- Android: Modal dialog

---

## Loading States

### Full Screen
```tsx
<View style={styles.loadingContainer}>
  <ActivityIndicator size="large" color={colors.primary} />
</View>
```

### Inline (Button)
```tsx
<Button loading={true} title="Loading..." />
```

### Skeleton
For list items while loading, use gray placeholder rectangles with animated opacity.

---

## Error States

### Inline Error
```tsx
<Text style={styles.errorText}>{error}</Text>

errorText: {
  color: colors.error,
  fontSize: 12,
  marginTop: spacing.xs,
}
```

### Toast/Alert
Use React Native's `Alert.alert()` for important errors.

### Empty State
```tsx
<View style={styles.emptyState}>
  <Ionicons name="search" size={48} color={colors.textTertiary} />
  <Text style={styles.emptyTitle}>No results found</Text>
  <Text style={styles.emptySubtitle}>Try adjusting your filters</Text>
</View>
```

---

## Accessibility

### Touch Targets
Minimum 44x44 points for all interactive elements.

### Labels
```tsx
accessibilityLabel="Book this court"
accessibilityHint="Opens the booking flow for this court"
accessibilityRole="button"
```

### Screen Reader
Use meaningful labels, announce loading states, announce navigation changes.

---

## File Organization

```
mobile/src/
├── components/
│   ├── Button.tsx
│   ├── Card.tsx
│   ├── Badge.tsx
│   ├── Input.tsx
│   ├── Avatar.tsx
│   ├── Section.tsx
│   ├── CourtTeamSelector.tsx
│   ├── SubmitScoreModal.tsx
│   └── PaymentCheckout.tsx
├── constants/
│   └── theme.ts
├── screens/
│   ├── onboarding/
│   ├── player/
│   └── courtOwner/
├── navigation/
│   ├── AppNavigator.tsx
│   ├── PlayerTabNavigator.tsx
│   └── CourtOwnerTabNavigator.tsx
├── contexts/
│   ├── AuthContext.tsx
│   ├── UserContext.tsx
│   ├── BookingsContext.tsx
│   ├── EventsContext.tsx
│   ├── LocationContext.tsx
│   └── OnboardingContext.tsx
├── services/api/
│   ├── client.ts
│   ├── auth.ts
│   ├── discovery.ts
│   ├── bookings.ts
│   ├── events.ts
│   ├── user.ts
│   ├── matchResults.ts
│   └── types.ts
├── hooks/
│   └── useApi.ts
└── types/
    └── index.ts
```

---

## Code Style

### Component Pattern
```tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, typography } from '../../constants/theme';

interface MyComponentProps {
  title: string;
  onPress?: () => void;
}

export const MyComponent: React.FC<MyComponentProps> = ({ title, onPress }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
  },
  title: {
    ...typography.h3,
    color: colors.text,
  },
});
```

### Naming Conventions
- Components: PascalCase (`MyComponent.tsx`)
- Screens: PascalCase with Screen suffix (`HomeScreen.tsx`)
- Hooks: camelCase with use prefix (`useApi.ts`)
- Contexts: PascalCase with Context suffix (`AuthContext.tsx`)
- Styles: camelCase (`styles.container`)

---

## Document References

- [theme.ts](mobile/src/constants/theme.ts) - Theme source file
- [APP_FLOW.md](APP_FLOW.md) - Navigation patterns
- [TECH_STACK.md](TECH_STACK.md) - Dependencies
