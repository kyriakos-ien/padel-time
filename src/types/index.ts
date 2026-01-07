export type UserType = 'player' | 'courtOwner';

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  userType: UserType;
  skillLevel?: SkillLevel;
  location?: string;
  matchesPlayed?: number;
  matchesWon?: number;
  rating?: number;
}

export interface Court {
  id: string;
  name: string;
  address: string;
  image?: string;
  pricePerHour: number;
  rating: number;
  reviewCount: number;
  isIndoor: boolean;
  amenities: string[];
  availableSlots?: TimeSlot[];
}

export interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  price: number;
}

export interface Match {
  id: string;
  courtId: string;
  courtName: string;
  date: string;
  time: string;
  playersNeeded: number;
  currentPlayers: Player[];
  skillLevel: SkillLevel;
  isPublic: boolean;
}

export interface Player {
  id: string;
  name: string;
  avatar?: string;
  skillLevel: SkillLevel;
  rating: number;
}

export interface LeaderboardEntry {
  rank: number;
  player: Player;
  points: number;
  matchesWon: number;
  matchesPlayed: number;
}
