import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Avatar, SkillBadge, Section, Button } from '../../components';
// Card import commented out for MVP (stats section hidden)
// import { Card } from '../../components';
import { colors, typography, spacing, borderRadius } from '../../constants/theme';
import { eventsApi, userApi } from '../../services/api';
import { GameEvent } from '../../services/api/types';
import { useAuth } from '../../contexts/AuthContext';
import { useLocation } from '../../contexts/LocationContext';
import { SkillLevel } from '../../types';

interface ProfileScreenProps {
  navigation: any;
}

type SidePreference = 'left' | 'right' | 'both';
type TimePreference = 'morning' | 'afternoon' | 'evening';
type HandPreference = 'left' | 'right';

// Helper function to map numeric level (1-10) to SkillLevel
const mapNumericLevelToSkillLevel = (level: number): SkillLevel => {
  if (level <= 2) return 'beginner';
  if (level <= 5) return 'intermediate';
  if (level <= 8) return 'advanced';
  return 'professional';
};

// Helper function to map backend preference values to frontend
const mapBackendHandToFrontend = (hand: string | null): HandPreference | null => {
  if (hand === 'LEFT') return 'left';
  if (hand === 'RIGHT') return 'right';
  return null; // No preference set
};

const mapBackendSideToFrontend = (side: string | null): SidePreference | null => {
  if (side === 'LEFT') return 'left';
  if (side === 'RIGHT') return 'right';
  return null; // No preference set (treat as 'both' in UI but null in state)
};

const mapBackendTimeToFrontend = (time: string | null): TimePreference | null => {
  if (!time) return null; // No preference set
  if (time === 'MORNING') return 'morning';
  if (time === 'AFTERNOON') return 'afternoon';
  if (time === 'EVENING') return 'evening';
  return null; // No preference
};

// Helper function to map frontend preferences to backend
const mapFrontendHandToBackend = (hand: HandPreference | null): 'LEFT' | 'RIGHT' | null => {
  if (hand === null) return null;
  return hand === 'left' ? 'LEFT' : 'RIGHT';
};

const mapFrontendSideToBackend = (side: SidePreference | null): 'LEFT' | 'RIGHT' | null => {
  if (side === null) return null;
  if (side === 'both') return null; // 'both' means no preference, save as null
  return side === 'left' ? 'LEFT' : 'RIGHT';
};

const mapFrontendTimeToBackend = (time: TimePreference | null): 'MORNING' | 'AFTERNOON' | 'EVENING' | null => {
  if (time === null) return null;
  if (time === 'morning') return 'MORNING';
  if (time === 'afternoon') return 'AFTERNOON';
  if (time === 'evening') return 'EVENING';
  return null;
};

// Format date for "Member since"
const formatMemberSince = (createdAt: string): string => {
  const date = new Date(createdAt);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};

// Achievements section commented out for MVP
// const achievements = [
//   {
//     id: '1',
//     icon: 'trophy',
//     title: 'First Victory',
//     description: 'Win your first match',
//     unlocked: true,
//     unlockedDate: 'Jan 15, 2024',
//     color: '#FBBF24',
//   },
//   {
//     id: '2',
//     icon: 'flame',
//     title: 'On Fire',
//     description: 'Win 5 matches in a row',
//     unlocked: true,
//     unlockedDate: 'Feb 20, 2024',
//     color: '#EF4444',
//   },
//   {
//     id: '3',
//     icon: 'people',
//     title: 'Team Player',
//     description: 'Play with 10 different partners',
//     unlocked: true,
//     unlockedDate: 'Mar 5, 2024',
//     color: '#3B82F6',
//   },
//   {
//     id: '4',
//     icon: 'star',
//     title: 'Rising Star',
//     description: 'Reach top 50 ranking',
//     unlocked: true,
//     unlockedDate: 'Apr 10, 2024',
//     color: '#8B5CF6',
//   },
//   {
//     id: '5',
//     icon: 'medal',
//     title: 'Century',
//     description: 'Play 100 matches',
//     unlocked: false,
//     progress: 45,
//     total: 100,
//     color: '#10B981',
//   },
//   {
//     id: '6',
//     icon: 'ribbon',
//     title: 'Champion',
//     description: 'Win a tournament',
//     unlocked: false,
//     color: '#F59E0B',
//   },
// ];

// Match data type for display
interface MatchDisplayData {
  id: string;
  date: string;
  time: string;
  venue: string;
  result?: 'won' | 'lost';
  score?: string;
  partner?: string;
  opponents?: string[];
  requiresScoreSubmission?: boolean;
  isCreator?: boolean;
  deadlinePassed?: boolean;
  matchResultId?: string;
  event: GameEvent;
}

// Preference Button Component
interface PreferenceButtonProps {
  label: string;
  icon?: string;
  isSelected: boolean;
  onPress: () => void;
  color?: string;
}

const PreferenceButton: React.FC<PreferenceButtonProps> = ({
  label,
  icon,
  isSelected,
  onPress,
  color,
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = () => {
    scale.value = withSequence(
      withTiming(0.9, { duration: 100 }),
      withSpring(1)
    );
    onPress();
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={1}>
      <Animated.View
        style={[
          styles.preferenceButton,
          isSelected && [styles.preferenceButtonActive, color ? { borderColor: color, backgroundColor: color + '15' } : {}],
          animatedStyle,
        ]}
      >
        {icon && (
          <Ionicons
            name={icon as any}
            size={20}
            color={isSelected ? (color || colors.primary) : colors.textSecondary}
          />
        )}
        <Text
          style={[
            styles.preferenceButtonText,
            isSelected && [styles.preferenceButtonTextActive, color ? { color } : {}],
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

// Achievement Card Component - Commented out for MVP
// interface AchievementCardProps {
//   achievement: typeof achievements[0];
// }

// const AchievementCard: React.FC<AchievementCardProps> = ({ achievement }) => {
//   const scale = useSharedValue(1);

//   const animatedStyle = useAnimatedStyle(() => ({
//     transform: [{ scale: scale.value }],
//   }));

//   const handlePress = () => {
//     if (achievement.unlocked) {
//       scale.value = withSequence(
//         withSpring(1.05),
//         withSpring(1)
//       );
//       Alert.alert(
//         achievement.title,
//         `${achievement.description}\n\nUnlocked: ${achievement.unlockedDate}`
//       );
//     } else if (achievement.progress) {
//       Alert.alert(
//         achievement.title,
//         `${achievement.description}\n\nProgress: ${achievement.progress}/${achievement.total}`
//       );
//     }
//   };

//   return (
//     <TouchableOpacity onPress={handlePress} activeOpacity={0.8}>
//       <Animated.View
//         style={[
//           styles.achievementCard,
//           !achievement.unlocked && styles.achievementLocked,
//           animatedStyle,
//         ]}
//       >
//         <View
//           style={[
//             styles.achievementIcon,
//             { backgroundColor: achievement.unlocked ? achievement.color + '20' : colors.backgroundTertiary },
//           ]}
//         >
//           <Ionicons
//             name={achievement.icon as any}
//             size={24}
//             color={achievement.unlocked ? achievement.color : colors.textTertiary}
//           />
//         </View>
//         <Text
//           style={[
//             styles.achievementTitle,
//             !achievement.unlocked && styles.achievementTitleLocked,
//           ]}
//           numberOfLines={1}
//         >
//           {achievement.title}
//         </Text>
//         {achievement.unlocked ? (
//           <Ionicons name="checkmark-circle" size={16} color={colors.secondary} />
//         ) : achievement.progress ? (
//           <View style={styles.progressContainer}>
//             <View style={styles.progressBar}>
//               <View
//                 style={[
//                   styles.progressFill,
//                   { width: `${(achievement.progress / achievement.total!) * 100}%` },
//                 ]}
//               />
//             </View>
//             <Text style={styles.progressText}>
//               {achievement.progress}/{achievement.total}
//             </Text>
//           </View>
//         ) : (
//           <Ionicons name="lock-closed" size={14} color={colors.textTertiary} />
//         )}
//       </Animated.View>
//     </TouchableOpacity>
//   );
// };

// Friend Card Component - Commented out for MVP (friends section removed)
// interface FriendCardProps {
//   friend: typeof friends[0];
// }

// const FriendCard: React.FC<FriendCardProps> = ({ friend }) => {
//   return (
//     <View style={styles.friendCard}>
//       <View style={styles.friendAvatarContainer}>
//         <Avatar name={friend.name} size="medium" />
//         {friend.online && <View style={styles.onlineIndicator} />}
//       </View>
//       <View style={styles.friendInfo}>
//         <Text style={styles.friendName}>{friend.name}</Text>
//         <SkillBadge level={friend.skillLevel} />
//       </View>
//     </View>
//   );
// };

// Match Card Component
interface MatchCardProps {
  match: MatchDisplayData;
  onPress?: () => void;
  onSubmitScore?: () => void;
}

const MatchCard: React.FC<MatchCardProps> = ({ match, onPress, onSubmitScore }) => {
  const isWin = match.result === 'won';
  const hasResult = match.result !== undefined;
  const showSubmitButton = match.requiresScoreSubmission && match.isCreator && !match.deadlinePassed;

  return (
    <View style={styles.matchCard}>
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} disabled={!hasResult}>
        <View style={styles.matchHeader}>
          <View style={styles.matchDateContainer}>
            <Text style={styles.matchDate}>{match.date}</Text>
            <Text style={styles.matchTime}>{match.time}</Text>
          </View>
          {hasResult && (
            <View style={[styles.matchResultBadge, isWin ? styles.matchWon : styles.matchLost]}>
              <Text style={[styles.matchResultText, isWin ? styles.matchWonText : styles.matchLostText]}>
                {isWin ? 'Won' : 'Lost'}
              </Text>
            </View>
          )}
          {showSubmitButton && (
            <View style={styles.urgentBadge}>
              <Ionicons name="alert-circle" size={14} color={colors.warning} />
            </View>
          )}
        </View>
        {match.score ? (
          <View style={styles.matchScore}>
            <Text style={styles.matchScoreText}>{match.score}</Text>
          </View>
        ) : (
          <View style={styles.matchScore}>
            <Text style={styles.noScoreText}>No score submitted</Text>
          </View>
        )}
        <View style={styles.matchDetails}>
          {match.partner && (
            <View style={styles.matchTeam}>
              <Ionicons name="people" size={14} color={colors.textSecondary} />
              <Text style={styles.matchTeamText}>with {match.partner}</Text>
            </View>
          )}
          <View style={styles.matchVenue}>
            <Ionicons name="location" size={14} color={colors.textSecondary} />
            <Text style={styles.matchVenueText} numberOfLines={1}>{match.venue}</Text>
          </View>
        </View>
      </TouchableOpacity>
      {showSubmitButton && (
        <Button
          title="Submit Score"
          onPress={onSubmitScore}
          size="small"
          style={styles.submitScoreButton}
        />
      )}
      {match.requiresScoreSubmission && match.deadlinePassed && (
        <View style={styles.deadlinePassedBadge}>
          <Text style={styles.deadlinePassedText}>Deadline Passed</Text>
        </View>
      )}
    </View>
  );
};

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const { user, updateProfile, logout } = useAuth();
  const { city, address } = useLocation();
  const [profileLoading, setProfileLoading] = useState(true);
  // Stats loading/data commented out for MVP (no ranking/points system yet)
  // const [statsLoading, setStatsLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<any>(null);
  // const [userStats, setUserStats] = useState<any>(null);
  const [handPreference, setHandPreference] = useState<HandPreference | null>(null);
  const [sidePreference, setSidePreference] = useState<SidePreference | null>(null);
  const [timePreference, setTimePreference] = useState<TimePreference | null>(null);
  const [myEvents, setMyEvents] = useState<GameEvent[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [recentMatches, setRecentMatches] = useState<MatchDisplayData[]>([]);
  const [updatingPreferences, setUpdatingPreferences] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const pendingPhotoAction = React.useRef<'camera' | 'gallery' | null>(null);

  // Debounce timer for batching preference updates
  const preferenceUpdateTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  const pendingPreferencesRef = React.useRef<{
    strong_hand?: 'LEFT' | 'RIGHT' | null;
    preferred_court_side?: 'LEFT' | 'RIGHT' | null;
    preferred_time_of_day?: 'MORNING' | 'AFTERNOON' | 'EVENING' | null;
  }>({});

  // Fetch data on initial mount
  useEffect(() => {
    fetchUserProfile();
    // fetchUserStats(); // Commented out for MVP (no ranking/points system yet)
    fetchMyMatches();
  }, []);

  // Refresh profile when screen comes into focus (e.g., returning from Settings)
  useFocusEffect(
    useCallback(() => {
      // Only refresh if we already have a profile (not initial load)
      if (userProfile) {
        fetchUserProfile();
      }
    }, [userProfile?.id])
  );

  // Update preferences when profile loads initially
  useEffect(() => {
    if (userProfile) {
      setHandPreference(mapBackendHandToFrontend(userProfile.strong_hand));
      setSidePreference(mapBackendSideToFrontend(userProfile.preferred_court_side));
      setTimePreference(mapBackendTimeToFrontend(userProfile.preferred_time_of_day));
    }
  }, [userProfile?.id]); // Only on initial load or when user changes

  const fetchUserProfile = React.useCallback(async () => {
    try {
      setProfileLoading(true);
      const profile = await userApi.getProfile();
      setUserProfile(profile);
    } catch (error) {
      console.error('Error fetching user profile:', error);
      Alert.alert('Error', 'Failed to load profile. Please try again.');
    } finally {
      setProfileLoading(false);
    }
  }, []);

  // fetchUserStats commented out for MVP (no ranking/points system yet)
  // const fetchUserStats = useCallback(async () => {
  //   try {
  //     setStatsLoading(true);
  //     const stats = await userApi.getMyStats();
  //     setUserStats(stats);
  //   } catch (error) {
  //     console.error('Error fetching user stats:', error);
  //     // Don't show alert for stats, just log error
  //   } finally {
  //     setStatsLoading(false);
  //   }
  // }, []);

  const fetchMyMatches = useCallback(async () => {
    try {
      setMatchesLoading(true);
      const events = await eventsApi.getMyEvents();
      setMyEvents(events);

      // Filter to ended matches and convert to display format
      const now = new Date();
      const endedEvents = events.filter((event) => {
        const slot = (event as any).bookings?.court_slots || event.slot;
        if (!slot?.end_at) return false;
        return new Date(slot.end_at) < now;
      });

      const matchData: MatchDisplayData[] = endedEvents.map((event) => {
        const slot = (event as any).bookings?.court_slots || event.slot;
        const club = event.club || (event as any).clubs;
        const court = event.court || (event as any).courts;
        const participants = event.participants || [];

        // Format date
        const matchDate = slot?.end_at ? new Date(slot.end_at) : new Date();
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        let dateStr = '';
        if (matchDate.toDateString() === today.toDateString()) {
          dateStr = 'Today';
        } else if (matchDate.toDateString() === yesterday.toDateString()) {
          dateStr = 'Yesterday';
        } else {
          dateStr = matchDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }

        const timeStr = slot?.start_at
          ? new Date(slot.start_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          : '';

        // Determine result and score from match_result
        const matchResult = (event as any).match_result;
        let result: 'won' | 'lost' | undefined;
        let score: string | undefined;

        if (matchResult && matchResult.score) {
          const scoreData = typeof matchResult.score === 'string'
            ? JSON.parse(matchResult.score)
            : matchResult.score;

          const sets = scoreData.sets || [];
          score = sets.map((s: any) => `${s.team1_score}-${s.team2_score}`).join(', ');

          // Determine if user won (simplified - check if user is in winning team)
          const userTeam = scoreData.team1?.includes(user?.id) ? 'team1' :
                          scoreData.team2?.includes(user?.id) ? 'team2' : null;

          if (userTeam) {
            let team1Wins = 0;
            let team2Wins = 0;
            for (const set of sets) {
              if (set.team1_score > set.team2_score) team1Wins++;
              else if (set.team2_score > set.team1_score) team2Wins++;
            }

            const winner = team1Wins === 2 ? 'team1' : 'team2';
            result = userTeam === winner ? 'won' : 'lost';
          }
        }

        // Get partner name (first other participant)
        const otherParticipants = participants.filter(p => p.user_id !== user?.id);
        const partner = otherParticipants[0]?.user
          ? `${otherParticipants[0].user.first_name} ${otherParticipants[0].user.last_name}`
          : undefined;

        const isCreator = (event as any).is_creator || event.creator_user_id === user?.id;
        const requiresScore = (event as any).requires_score_submission || false;
        const deadlinePassed = (event as any).deadline_passed || false;

        return {
          id: event.id,
          date: dateStr,
          time: timeStr,
          venue: `${club?.name || 'Unknown Club'}${court?.name ? ` - ${court.name}` : ''}`,
          result,
          score,
          partner,
          requiresScoreSubmission: requiresScore,
          isCreator,
          deadlinePassed,
          matchResultId: matchResult?.id,
          event,
        };
      }).slice(0, 10); // Limit to 10 most recent

      setRecentMatches(matchData);
    } catch (error) {
      console.error('Error fetching matches:', error);
      // Keep empty array on error
    } finally {
      setMatchesLoading(false);
    }
  }, [user?.id]);

  // Debounced batch save function for preferences
  const batchSavePreferences = React.useCallback(async () => {
    // Clear any existing timer
    if (preferenceUpdateTimerRef.current) {
      clearTimeout(preferenceUpdateTimerRef.current);
      preferenceUpdateTimerRef.current = null;
    }

    // Set a new timer to batch the updates (1 second delay)
    preferenceUpdateTimerRef.current = setTimeout(async () => {
      const pending = { ...pendingPreferencesRef.current };
      
      // Only save if there are pending changes
      if (Object.keys(pending).length === 0) {
        return;
      }

      // Clear pending immediately to prevent duplicate saves
      pendingPreferencesRef.current = {};

      try {
        setUpdatingPreferences(true);
        // Build update object, including null values to clear preferences
        const updateData: any = {};
        if ('strong_hand' in pending) {
          updateData.strong_hand = pending.strong_hand;
        }
        if ('preferred_court_side' in pending) {
          updateData.preferred_court_side = pending.preferred_court_side;
        }
        if ('preferred_time_of_day' in pending) {
          updateData.preferred_time_of_day = pending.preferred_time_of_day;
        }
        
        // Only send update if there are values to update
        if (Object.keys(updateData).length === 0) {
          setUpdatingPreferences(false);
          return;
        }
        
        const result = await updateProfile(updateData);
        
        if (!result.success) {
          Alert.alert('Error', result.error || 'Failed to update preferences. Please try again.');
          // Revert changes on error
          if (userProfile) {
            setHandPreference(mapBackendHandToFrontend(userProfile.strong_hand));
            setSidePreference(mapBackendSideToFrontend(userProfile.preferred_court_side));
            setTimePreference(mapBackendTimeToFrontend(userProfile.preferred_time_of_day));
          }
        } else {
          // Refresh profile to get updated data and sync UI
          const refreshedProfile = await userApi.getProfile();
          setUserProfile(refreshedProfile);
          // Immediately update preferences from the refreshed profile to sync UI with backend
          setHandPreference(mapBackendHandToFrontend(refreshedProfile.strong_hand));
          setSidePreference(mapBackendSideToFrontend(refreshedProfile.preferred_court_side));
          setTimePreference(mapBackendTimeToFrontend(refreshedProfile.preferred_time_of_day));
        }
      } catch (error) {
        console.error('Error updating preferences:', error);
        Alert.alert('Error', 'Failed to update preferences. Please try again.');
        // Revert changes on error
        if (userProfile) {
          setHandPreference(mapBackendHandToFrontend(userProfile.strong_hand));
          setSidePreference(mapBackendSideToFrontend(userProfile.preferred_court_side));
          setTimePreference(mapBackendTimeToFrontend(userProfile.preferred_time_of_day));
        }
      } finally {
        setUpdatingPreferences(false);
      }
    }, 1000); // 1 second delay before saving
  }, [updateProfile, userProfile, fetchUserProfile]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (preferenceUpdateTimerRef.current) {
        clearTimeout(preferenceUpdateTimerRef.current);
      }
    };
  }, []);

  const handleTimePreferenceChange = (time: TimePreference | null) => {
    setTimePreference(time);
    // Add to pending updates (include null to clear preference)
    pendingPreferencesRef.current.preferred_time_of_day = mapFrontendTimeToBackend(time);
    batchSavePreferences();
  };

  const handleHandPreferenceChange = (hand: HandPreference | null) => {
    setHandPreference(hand);
    // Add to pending updates (include null to clear preference)
    pendingPreferencesRef.current.strong_hand = mapFrontendHandToBackend(hand);
    batchSavePreferences();
  };

  const handleSidePreferenceChange = (side: SidePreference | null) => {
    setSidePreference(side);
    // Add to pending updates (include null to clear preference)
    pendingPreferencesRef.current.preferred_court_side = mapFrontendSideToBackend(side);
    batchSavePreferences();
  };

  const handleSubmitScore = (eventId: string) => {
    navigation.navigate('SubmitResult', { eventId });
  };

  const handleMatchPress = (match: MatchDisplayData) => {
    if (match.matchResultId) {
      navigation.navigate('ConfirmResult', { matchResultId: match.matchResultId });
    } else if (match.result) {
      navigation.navigate('MatchDetail', { matchId: match.id });
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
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
      ]
    );
  };

  // Photo upload handlers
  const handleAvatarPress = () => {
    setShowPhotoModal(true);
  };

  const requestCameraPermission = async (): Promise<boolean> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Camera Permission Required',
        'Please grant camera permission in your device settings to take photos.',
        [{ text: 'OK' }]
      );
      return false;
    }
    return true;
  };

  const launchCamera = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadPhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo. Please try again.');
    }
  };

  const launchGallery = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadPhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error selecting photo:', error);
      Alert.alert('Error', 'Failed to select photo. Please try again.');
    }
  };

  const handleTakePhoto = () => {
    pendingPhotoAction.current = 'camera';
    setShowPhotoModal(false);
  };

  const handleChooseFromGallery = () => {
    pendingPhotoAction.current = 'gallery';
    setShowPhotoModal(false);
  };

  const handlePhotoModalClose = () => {
    const action = pendingPhotoAction.current;
    pendingPhotoAction.current = null;

    if (action === 'camera') {
      launchCamera();
    } else if (action === 'gallery') {
      launchGallery();
    }
  };

  const uploadPhoto = async (uri: string) => {
    setUploadingPhoto(true);

    try {
      // For now, we'll use the local URI as a placeholder
      // In production, you would upload to Supabase Storage and get a public URL
      // Example Supabase upload:
      // const fileName = `avatars/${user?.id}/${Date.now()}.jpg`;
      // const { data, error } = await supabase.storage
      //   .from('avatars')
      //   .upload(fileName, file, { contentType: 'image/jpeg' });
      // const publicUrl = supabase.storage.from('avatars').getPublicUrl(fileName).data.publicUrl;

      // For MVP, store the local URI (will work during the session)
      // TODO: Implement actual Supabase Storage upload
      const result = await updateProfile({ avatar_url: uri });

      if (result.success) {
        // Refresh profile to get updated avatar
        await fetchUserProfile();
        Alert.alert('Success', 'Profile photo updated!');
      } else {
        Alert.alert('Error', result.error || 'Failed to update profile photo.');
      }
    } catch (error) {
      console.error('Error uploading photo:', error);
      Alert.alert('Error', 'Failed to upload photo. Please try again.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setShowPhotoModal(false);

    Alert.alert(
      'Remove Photo',
      'Are you sure you want to remove your profile photo?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setUploadingPhoto(true);
            try {
              const result = await updateProfile({ avatar_url: null });
              if (result.success) {
                await fetchUserProfile();
                Alert.alert('Success', 'Profile photo removed.');
              } else {
                Alert.alert('Error', result.error || 'Failed to remove profile photo.');
              }
            } catch (error) {
              console.error('Error removing photo:', error);
              Alert.alert('Error', 'Failed to remove photo. Please try again.');
            } finally {
              setUploadingPhoto(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
          <TouchableOpacity style={styles.settingsButton} onPress={() => navigation.navigate('Settings')}>
            <Ionicons name="settings-outline" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Profile Card */}
        <View style={styles.profileSection}>
          {profileLoading && !userProfile ? (
            <View style={styles.profileLoadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <>
              <TouchableOpacity style={styles.avatarContainer} onPress={handleAvatarPress} disabled={uploadingPhoto}>
                {uploadingPhoto ? (
                  <View style={styles.avatarLoadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                  </View>
                ) : (
                  <Avatar
                    source={userProfile?.avatar_url || undefined}
                    name={userProfile ? `${userProfile.first_name} ${userProfile.last_name}` : user?.first_name ? `${user.first_name} ${user.last_name}` : 'User'}
                    size="xlarge"
                  />
                )}
                <View style={styles.editAvatarBadge}>
                  <Ionicons name="camera" size={14} color={colors.textInverse} />
                </View>
              </TouchableOpacity>
              <Text style={styles.userName} numberOfLines={1}>
                {userProfile ? `${userProfile.first_name} ${userProfile.last_name}` : user?.first_name ? `${user.first_name} ${user.last_name}` : 'User'}
              </Text>
              {(city || address) && (
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
                  <Text style={styles.location}>
                    {city ? (address ? `${city}, ${address.split(',')[0]}` : city) : address || ''}
                  </Text>
                </View>
              )}
              <View style={styles.skillBadgeContainer}>
                <SkillBadge
                  level={userProfile ? mapNumericLevelToSkillLevel(userProfile.level) : 'beginner'}
                />
              </View>
            </>
          )}
        </View>

        {/* Stats - Commented out for MVP (no ranking/points system yet) */}
        {/* <Card style={styles.statsCard}>
          {statsLoading ? (
            <View style={styles.statsLoadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : (
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{userStats?.matches_played || 0}</Text>
                <Text style={styles.statLabel}>Matches</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {userStats?.win_rate ? Math.round(userStats.win_rate) : 0}%
                </Text>
                <Text style={styles.statLabel}>Win Rate</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{userStats?.points || userProfile?.points || 0}</Text>
                <Text style={styles.statLabel}>Points</Text>
              </View>
            </View>
          )}
        </Card> */}

        {/* Recent Matches */}
        <Section
          title="Recent Matches"
          actionLabel="View All"
          onAction={() => {}}
          style={styles.section}
        >
          {matchesLoading ? (
            <View style={styles.matchesLoadingContainer}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.matchesLoadingText}>Loading matches...</Text>
            </View>
          ) : recentMatches.length === 0 ? (
            <View style={styles.emptyMatchesContainer}>
              <Ionicons name="trophy-outline" size={48} color={colors.textTertiary} />
              <Text style={styles.emptyMatchesText}>No matches yet</Text>
              <Text style={styles.emptyMatchesSubtext}>Your match history will appear here</Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.matchesScroll}
            >
              {recentMatches.map((match) => (
                <MatchCard
                  key={match.id}
                  match={match}
                  onPress={() => handleMatchPress(match)}
                  onSubmitScore={() => handleSubmitScore(match.id)}
                />
              ))}
            </ScrollView>
          )}
        </Section>

        {/* Player Preferences */}
        <Section title="Player Preferences" style={styles.section}>

          {/* Best Hand Preference */}
          <View style={styles.preferenceGroup}>
            <View style={styles.preferenceHeader}>
              <Ionicons name="hand-left" size={20} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Best Hand</Text>
            </View>
            <Text style={styles.preferenceDescription}>
              Which is your dominant hand?
            </Text>
            <View style={styles.preferenceOptions}>
              <PreferenceButton
                label="Left"
                icon="hand-left"
                isSelected={handPreference === 'left'}
                onPress={() => {
                  const newValue = handPreference === 'left' ? null : 'left';
                  handleHandPreferenceChange(newValue);
                }}
              />
              <PreferenceButton
                label="Right"
                icon="hand-right"
                isSelected={handPreference === 'right'}
                onPress={() => {
                  const newValue = handPreference === 'right' ? null : 'right';
                  handleHandPreferenceChange(newValue);
                }}
              />
            </View>
          </View>

          {/* Side Preference */}
          <View style={styles.preferenceGroup}>
            <View style={styles.preferenceHeader}>
              <Ionicons name="swap-horizontal" size={20} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Court Side</Text>
            </View>
            <Text style={styles.preferenceDescription}>
              Which side of the court do you prefer?
            </Text>
            <View style={styles.preferenceOptions}>
              <PreferenceButton
                label="Left"
                icon="arrow-back"
                isSelected={sidePreference === 'left'}
                onPress={() => {
                  const newValue = sidePreference === 'left' ? null : 'left';
                  handleSidePreferenceChange(newValue);
                }}
              />
              <PreferenceButton
                label="Right"
                icon="arrow-forward"
                isSelected={sidePreference === 'right'}
                onPress={() => {
                  const newValue = sidePreference === 'right' ? null : 'right';
                  handleSidePreferenceChange(newValue);
                }}
              />
              <PreferenceButton
                label="Both"
                icon="sync"
                isSelected={sidePreference === null}
                onPress={() => handleSidePreferenceChange(null)}
              />
            </View>
          </View>

          {/* Time Preference */}
          <View style={styles.preferenceGroup}>
            <View style={styles.preferenceHeader}>
              <Ionicons name="time" size={20} color={colors.primary} />
              <Text style={styles.preferenceTitle}>Preferred Time</Text>
            </View>
            <Text style={styles.preferenceDescription}>
              When do you usually play?
            </Text>
            <View style={styles.preferenceOptions}>
              <PreferenceButton
                label="Morning"
                icon="sunny"
                isSelected={timePreference === 'morning'}
                onPress={() => {
                  const newValue = timePreference === 'morning' ? null : 'morning';
                  handleTimePreferenceChange(newValue);
                }}
                color="#F59E0B"
              />
              <PreferenceButton
                label="Afternoon"
                icon="partly-sunny"
                isSelected={timePreference === 'afternoon'}
                onPress={() => {
                  const newValue = timePreference === 'afternoon' ? null : 'afternoon';
                  handleTimePreferenceChange(newValue);
                }}
                color="#3B82F6"
              />
              <PreferenceButton
                label="Evening"
                icon="moon"
                isSelected={timePreference === 'evening'}
                onPress={() => {
                  const newValue = timePreference === 'evening' ? null : 'evening';
                  handleTimePreferenceChange(newValue);
                }}
                color="#8B5CF6"
              />
            </View>
          </View>
        </Section>

        {/* Achievements - Commented out for MVP */}
        {/* <Section
          title="Achievements"
          actionLabel={`${achievements.filter(a => a.unlocked).length}/${achievements.length}`}
          onAction={() => navigation.navigate('Achievements')}
          style={styles.section}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.achievementsScroll}
          >
            {achievements.map((achievement) => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </ScrollView>
        </Section> */}

        {/* Friends - Removed for MVP */}

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickAction} onPress={() => {}}>
            <Ionicons name="card-outline" size={22} color={colors.textSecondary} />
            <Text style={styles.quickActionText}>Payment</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => {}}>
            <Ionicons name="notifications-outline" size={22} color={colors.textSecondary} />
            <Text style={styles.quickActionText}>Notifications</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('Help')}>
            <Ionicons name="help-circle-outline" size={22} color={colors.textSecondary} />
            <Text style={styles.quickActionText}>Help</Text>
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color={colors.error} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        {userProfile?.created_at && (
          <Text style={styles.memberSince}>
            Member since {formatMemberSince(userProfile.created_at)}
          </Text>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>

      {/* Photo Picker Modal */}
      <Modal
        visible={showPhotoModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhotoModal(false)}
        onDismiss={handlePhotoModalClose}
      >
        <View style={styles.photoModalOverlay}>
          <TouchableOpacity
            style={styles.photoModalBackdrop}
            onPress={() => setShowPhotoModal(false)}
          />
          <View style={styles.photoModalContent}>
            <Text style={styles.photoModalTitle}>Change Profile Photo</Text>

            <TouchableOpacity style={styles.photoModalOption} onPress={handleTakePhoto}>
              <View style={styles.photoModalIconContainer}>
                <Ionicons name="camera" size={24} color={colors.primary} />
              </View>
              <Text style={styles.photoModalOptionText}>Take Photo</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.photoModalOption} onPress={handleChooseFromGallery}>
              <View style={styles.photoModalIconContainer}>
                <Ionicons name="images" size={24} color={colors.primary} />
              </View>
              <Text style={styles.photoModalOptionText}>Choose from Gallery</Text>
            </TouchableOpacity>

            {userProfile?.avatar_url && (
              <TouchableOpacity style={styles.photoModalOption} onPress={handleRemovePhoto}>
                <View style={[styles.photoModalIconContainer, styles.photoModalIconDanger]}>
                  <Ionicons name="trash" size={24} color={colors.error} />
                </View>
                <Text style={[styles.photoModalOptionText, styles.photoModalOptionDanger]}>
                  Remove Photo
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.photoModalCancelButton}
              onPress={() => setShowPhotoModal(false)}
            >
              <Text style={styles.photoModalCancelText}>Cancel</Text>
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
  settingsButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSection: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  profileLoadingContainer: {
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarContainer: {
    position: 'relative',
  },
  editAvatarBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  userName: {
    ...typography.h2,
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  location: {
    ...typography.body,
    color: colors.textSecondary,
  },
  skillBadgeContainer: {
    marginTop: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    ...typography.h3,
    color: colors.text,
    marginBottom: 2,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: colors.borderLight,
  },
  section: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  preferenceGroup: {
    marginBottom: spacing.lg,
  },
  preferenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  preferenceTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.text,
  },
  preferenceDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  preferenceOptions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  preferenceButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.backgroundSecondary,
  },
  preferenceButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight + '15',
  },
  preferenceButtonText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  preferenceButtonTextActive: {
    color: colors.primary,
  },
  achievementsScroll: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  matchesScroll: {
    gap: spacing.sm,
    paddingRight: spacing.lg,
  },
  matchCard: {
    width: 200,
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  matchDateContainer: {},
  matchDate: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.text,
  },
  matchTime: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  matchResultBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  matchWon: {
    backgroundColor: colors.secondary + '20',
  },
  matchLost: {
    backgroundColor: colors.error + '20',
  },
  matchResultText: {
    ...typography.caption,
    fontWeight: '600',
  },
  matchWonText: {
    color: colors.secondary,
  },
  matchLostText: {
    color: colors.error,
  },
  matchScore: {
    marginBottom: spacing.sm,
  },
  matchScoreText: {
    ...typography.h3,
    color: colors.text,
  },
  matchDetails: {
    gap: spacing.xs,
  },
  matchTeam: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  matchTeamText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  matchVenue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  matchVenueText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  urgentBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.warning,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  submitScoreButton: {
    marginTop: spacing.sm,
    width: '100%',
  },
  deadlinePassedBadge: {
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.error + '15',
    borderRadius: borderRadius.sm,
    alignItems: 'center',
  },
  deadlinePassedText: {
    ...typography.caption,
    color: colors.error,
    fontWeight: '600',
  },
  noScoreText: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    fontStyle: 'italic',
  },
  matchesLoadingContainer: {
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  matchesLoadingText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  emptyMatchesContainer: {
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyMatchesText: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  emptyMatchesSubtext: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  achievementCard: {
    width: 100,
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  achievementLocked: {
    opacity: 0.6,
  },
  achievementIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  achievementTitle: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  achievementTitleLocked: {
    color: colors.textSecondary,
  },
  progressContainer: {
    width: '100%',
    alignItems: 'center',
  },
  progressBar: {
    width: '100%',
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  progressText: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textTertiary,
    marginTop: 2,
  },
  friendsCard: {
    padding: 0,
    overflow: 'hidden',
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  friendAvatarContainer: {
    position: 'relative',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.secondary,
    borderWidth: 2,
    borderColor: colors.card,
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
  friendDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginLeft: spacing.md + 48,
  },
  viewAllFriends: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    gap: spacing.xs,
  },
  viewAllFriendsText: {
    ...typography.bodySmall,
    fontWeight: '500',
    color: colors.primary,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.lg,
  },
  quickAction: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  quickActionText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  logoutText: {
    ...typography.body,
    fontWeight: '500',
    color: colors.error,
  },
  memberSince: {
    ...typography.caption,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  bottomPadding: {
    height: spacing.xxl,
  },
  statsLoadingContainer: {
    padding: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLoadingContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoModalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  photoModalBackdrop: {
    flex: 1,
  },
  photoModalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  photoModalTitle: {
    ...typography.h3,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  photoModalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  photoModalIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoModalIconDanger: {
    backgroundColor: colors.error + '15',
  },
  photoModalOptionText: {
    ...typography.body,
    color: colors.text,
    fontWeight: '500',
  },
  photoModalOptionDanger: {
    color: colors.error,
  },
  photoModalCancelButton: {
    marginTop: spacing.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: borderRadius.md,
  },
  photoModalCancelText: {
    ...typography.body,
    color: colors.textSecondary,
    fontWeight: '600',
  },
});
