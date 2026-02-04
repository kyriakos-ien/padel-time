import { useState, useEffect, useMemo } from 'react';
import { Save, Plus, Trash2, Clock, Info, AlertTriangle } from 'lucide-react';
import Header from '../components/layout/Header';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import { useAuthStore } from '../store/auth';
import { useClubDataStore } from '../store/clubData';
import {
  getClubDetails,
  updateClub,
  getOperatingHours,
  updateOperatingHours,
  getPricingRules,
  createPricingRule,
  deletePricingRule,
} from '../api/settings';
import type { Club, OperatingHours, PricingRule, ClubOpenHours, SlotDuration } from '../types';
import { cn } from '../utils/cn';

// Days ordered Monday to Sunday
const DAYS_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DURATION_OPTIONS: { value: SlotDuration; label: string }[] = [
  { value: 60, label: '60 min' },
  { value: 90, label: '90 min' },
  { value: 120, label: '120 min' },
];

interface TimeRange {
  start_time: string;
  end_time: string;
  price: number;
}

const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hours = Math.floor(i / 2);
  const minutes = i % 2 === 0 ? '00' : '30';
  return `${hours.toString().padStart(2, '0')}:${minutes}`;
});

const DEFAULT_HOURS: OperatingHours[] = Array.from({ length: 7 }, (_, i) => ({
  weekday: i,
  open_time: '09:00',
  close_time: '23:00',
  is_closed: false,
}));

// Helper to create smart default periods (morning, afternoon, evening)
function createDefaultPeriods(openHour: number, closeHour: number): TimeRange[] {
  const totalHours = closeHour - openHour;

  if (totalHours <= 4) {
    return [{
      start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
      end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
      price: 30
    }];
  }

  if (totalHours <= 8) {
    const midPoint = openHour + Math.floor(totalHours / 2);
    return [
      {
        start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
        end_time: `${midPoint.toString().padStart(2, '0')}:00:00`,
        price: 25
      },
      {
        start_time: `${midPoint.toString().padStart(2, '0')}:00:00`,
        end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
        price: 35
      }
    ];
  }

  const morningEnd = Math.max(openHour + 3, Math.min(14, closeHour));
  const eveningStart = Math.min(Math.max(18, openHour + 6), closeHour);

  const periods: TimeRange[] = [];

  if (openHour < morningEnd) {
    periods.push({
      start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
      end_time: `${morningEnd.toString().padStart(2, '0')}:00:00`,
      price: 20
    });
  }

  if (morningEnd < eveningStart) {
    periods.push({
      start_time: `${morningEnd.toString().padStart(2, '0')}:00:00`,
      end_time: `${eveningStart.toString().padStart(2, '0')}:00:00`,
      price: 30
    });
  }

  if (eveningStart < closeHour) {
    periods.push({
      start_time: `${eveningStart.toString().padStart(2, '0')}:00:00`,
      end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
      price: 40
    });
  }

  return periods.length > 0 ? periods : [{
    start_time: `${openHour.toString().padStart(2, '0')}:00:00`,
    end_time: `${closeHour.toString().padStart(2, '0')}:00:00`,
    price: 30
  }];
}

export default function SettingsPage() {
  const { club, setClub } = useAuthStore();
  const { updateHoursCache } = useClubDataStore();
  const [clubData, setClubData] = useState<Partial<Club>>({});
  const [hours, setHours] = useState<OperatingHours[]>(DEFAULT_HOURS);
  const [pricingRules, setPricingRules] = useState<PricingRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPricing, setSavingPricing] = useState(false);
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'venue' | 'hours' | 'pricing'>('venue');

  // Slot durations state
  const [slotDurations, setSlotDurations] = useState<SlotDuration[]>([90]);

  // Pricing state
  const [pricingType, setPricingType] = useState<'fixed' | 'dynamic'>('fixed');
  const [fixedPrice, setFixedPrice] = useState(30);
  const [selectedDay, setSelectedDay] = useState(1); // Monday by default
  const [dayRanges, setDayRanges] = useState<Record<number, TimeRange[]>>({});

  useEffect(() => {
    if (club) {
      loadSettings();
    }
  }, [club]);

  const loadSettings = async () => {
    if (!club) return;
    setLoading(true);

    try {
      const [details, hoursData, pricing] = await Promise.all([
        getClubDetails(club.id),
        getOperatingHours(club.id),
        getPricingRules(club.id),
      ]);

      setClubData(details);

      // Load slot durations from club
      if (details.slot_durations && details.slot_durations.length > 0) {
        setSlotDurations(details.slot_durations);
      }

      // Convert backend hours to display format
      let convertedHours: OperatingHours[] = DEFAULT_HOURS;
      if (hoursData && hoursData.length > 0) {
        convertedHours = Array.from({ length: 7 }, (_, weekday) => {
          const found = hoursData.find((h) => h.weekday === weekday);
          if (found) {
            return {
              weekday,
              open_time: found.open_time.slice(0, 5),
              close_time: found.close_time.slice(0, 5),
              is_closed: false,
            };
          }
          return {
            weekday,
            open_time: '09:00',
            close_time: '23:00',
            is_closed: true,
          };
        });
        setHours(convertedHours);
      }

      setPricingRules(pricing || []);

      // Initialize day ranges from pricing rules
      if (pricing && pricing.length > 0) {
        // Check if we have dynamic pricing (day-specific rules)
        const hasDynamicPricing = pricing.some((r) => r.weekday !== null);
        if (hasDynamicPricing) {
          setPricingType('dynamic');
          const ranges: Record<number, TimeRange[]> = {};
          for (let i = 0; i < 7; i++) {
            const dayRules = pricing.filter((r) => r.weekday === i);
            if (dayRules.length > 0) {
              ranges[i] = dayRules.map((r) => ({
                start_time: r.start_time,
                end_time: r.end_time,
                price: r.price_total / 100,
              }));
            } else {
              ranges[i] = [];
            }
          }
          setDayRanges(ranges);
        } else if (pricing.length > 0) {
          // Fixed pricing - use first rule's price
          setPricingType('fixed');
          setFixedPrice(pricing[0].price_total / 100);
        }
      } else {
        // Initialize with default day ranges based on operating hours
        initializeDayRanges(convertedHours);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
      setClubData({
        name: club.name,
        address: club.address,
        city: club.city,
        country: club.country,
        phone: club.phone || '',
        email: club.email || '',
        description: club.description || '',
        website: club.website || '',
        facebook_url: club.facebook_url || '',
        instagram_url: club.instagram_url || '',
      });
      if (club.slot_durations && club.slot_durations.length > 0) {
        setSlotDurations(club.slot_durations);
      }
    } finally {
      setLoading(false);
    }
  };

  const initializeDayRanges = (operatingHours: OperatingHours[]) => {
    const ranges: Record<number, TimeRange[]> = {};
    for (let i = 0; i < 7; i++) {
      const dayHours = operatingHours.find((h) => h.weekday === i);
      if (dayHours && !dayHours.is_closed) {
        const openHour = parseInt(dayHours.open_time.slice(0, 2));
        const closeHour = parseInt(dayHours.close_time.slice(0, 2));
        ranges[i] = createDefaultPeriods(openHour, closeHour);
      } else {
        ranges[i] = [];
      }
    }
    setDayRanges(ranges);
  };

  const handleSaveVenue = async () => {
    if (!club) return;
    setSaving(true);
    setMessage('');

    try {
      const updatedClub = await updateClub(club.id, {
        name: clubData.name,
        description: clubData.description,
        address: clubData.address,
        city: clubData.city,
        country: clubData.country,
        phone: clubData.phone,
        email: clubData.email,
        website: clubData.website || null,
        facebook_url: clubData.facebook_url || null,
        instagram_url: clubData.instagram_url || null,
      });
      setClub({ ...club, ...updatedClub });
      setMessage('Venue settings saved!');
    } catch (error) {
      console.error('Error saving venue:', error);
      setMessage('Error saving venue settings');
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const handleSaveHours = async () => {
    if (!club) return;
    setSaving(true);
    setMessage('');

    try {
      // Convert to backend format - only include open days with seconds in time
      const hoursToSave = hours
        .filter((h) => !h.is_closed)
        .map((h) => ({
          weekday: h.weekday,
          open_time: h.open_time.length === 5 ? `${h.open_time}:00` : h.open_time,
          close_time: h.close_time.length === 5 ? `${h.close_time}:00` : h.close_time,
        }));

      await updateOperatingHours(club.id, hoursToSave);

      // Update the cache with the new hours
      const cacheHours: ClubOpenHours[] = hoursToSave.map((h, index) => ({
        id: `h${index}`,
        club_id: club.id,
        weekday: h.weekday,
        open_time: h.open_time,
        close_time: h.close_time,
        created_at: new Date().toISOString(),
      }));
      updateHoursCache(cacheHours);

      setMessage('Operating hours saved!');
    } catch (error) {
      console.error('Error saving hours:', error);
      setMessage('Error saving operating hours');
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const updateHour = (weekday: number, field: keyof OperatingHours, value: string | boolean) => {
    setHours((prev) =>
      prev.map((h) =>
        h.weekday === weekday ? { ...h, [field]: value } : h
      )
    );
  };

  // Slot duration handlers
  const handleDurationToggle = (duration: SlotDuration) => {
    if (slotDurations.includes(duration)) {
      if (slotDurations.length > 1) {
        setSlotDurations(slotDurations.filter((d) => d !== duration));
      }
    } else {
      setSlotDurations([...slotDurations, duration].sort((a, b) => a - b));
    }
  };

  // Get time options for a specific day based on operating hours
  const getTimeOptionsForDay = (weekday: number): string[] => {
    const dayHours = hours.find((h) => h.weekday === weekday);
    if (!dayHours || dayHours.is_closed) return [];

    const openHour = parseInt(dayHours.open_time.slice(0, 2));
    const closeHour = parseInt(dayHours.close_time.slice(0, 2));

    const options: string[] = [];
    for (let hour = openHour; hour <= closeHour; hour++) {
      options.push(`${hour.toString().padStart(2, '0')}:00`);
    }
    return options;
  };

  const isDayClosed = (weekday: number): boolean => {
    const dayHours = hours.find((h) => h.weekday === weekday);
    return !dayHours || dayHours.is_closed;
  };

  // Check if all operating hours are covered for a specific day
  const validateDayCoverage = (weekday: number, ranges: TimeRange[]): { covered: boolean; gaps: string[] } => {
    const dayHours = hours.find((h) => h.weekday === weekday);
    if (!dayHours || dayHours.is_closed) return { covered: true, gaps: [] };

    const openHour = parseInt(dayHours.open_time.slice(0, 2));
    const closeHour = parseInt(dayHours.close_time.slice(0, 2));

    if (ranges.length === 0) {
      return { covered: false, gaps: [`${openHour}:00 - ${closeHour}:00`] };
    }

    const sortedRanges = [...ranges].sort((a, b) =>
      parseInt(a.start_time.slice(0, 2)) - parseInt(b.start_time.slice(0, 2))
    );

    const gaps: string[] = [];

    const firstStart = parseInt(sortedRanges[0].start_time.slice(0, 2));
    if (firstStart > openHour) {
      gaps.push(`${openHour}:00 - ${firstStart}:00`);
    }

    for (let i = 0; i < sortedRanges.length - 1; i++) {
      const currentEnd = parseInt(sortedRanges[i].end_time.slice(0, 2));
      const nextStart = parseInt(sortedRanges[i + 1].start_time.slice(0, 2));
      if (currentEnd < nextStart) {
        gaps.push(`${currentEnd}:00 - ${nextStart}:00`);
      }
    }

    const lastEnd = parseInt(sortedRanges[sortedRanges.length - 1].end_time.slice(0, 2));
    if (lastEnd < closeHour) {
      gaps.push(`${lastEnd}:00 - ${closeHour}:00`);
    }

    return { covered: gaps.length === 0, gaps };
  };

  // Check for overlapping time ranges
  const checkOverlaps = (ranges: TimeRange[]): string[] => {
    if (ranges.length < 2) return [];

    const overlaps: string[] = [];
    const sortedRanges = [...ranges].sort((a, b) =>
      parseInt(a.start_time.slice(0, 2)) - parseInt(b.start_time.slice(0, 2))
    );

    for (let i = 0; i < sortedRanges.length - 1; i++) {
      const currentEnd = parseInt(sortedRanges[i].end_time.slice(0, 2));
      const nextStart = parseInt(sortedRanges[i + 1].start_time.slice(0, 2));

      if (currentEnd > nextStart) {
        overlaps.push(`${sortedRanges[i].start_time.slice(0, 5)}-${sortedRanges[i].end_time.slice(0, 5)} overlaps with ${sortedRanges[i + 1].start_time.slice(0, 5)}-${sortedRanges[i + 1].end_time.slice(0, 5)}`);
      }
    }

    return overlaps;
  };

  const handleAddRange = () => {
    const dayHours = hours.find((h) => h.weekday === selectedDay);
    if (!dayHours || dayHours.is_closed) return;

    const closeHour = parseInt(dayHours.close_time.slice(0, 2));
    const currentRanges = dayRanges[selectedDay] || [];
    const lastRange = currentRanges[currentRanges.length - 1];
    const startHour = lastRange ? parseInt(lastRange.end_time.slice(0, 2)) : parseInt(dayHours.open_time.slice(0, 2));
    const newEndHour = Math.min(startHour + 2, closeHour);

    if (startHour >= closeHour) return;

    setDayRanges({
      ...dayRanges,
      [selectedDay]: [
        ...currentRanges,
        {
          start_time: `${startHour.toString().padStart(2, '0')}:00:00`,
          end_time: `${newEndHour.toString().padStart(2, '0')}:00:00`,
          price: 25,
        },
      ],
    });
  };

  const handleRemoveRange = (index: number) => {
    setDayRanges({
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].filter((_, i) => i !== index),
    });
  };

  const handleRangeChange = (index: number, field: keyof TimeRange, value: string | number) => {
    setDayRanges({
      ...dayRanges,
      [selectedDay]: dayRanges[selectedDay].map((r, i) =>
        i === index ? { ...r, [field]: field === 'price' ? Number(value) : `${value}:00` } : r
      ),
    });
  };

  const copyToAllDays = () => {
    const sourceRanges = dayRanges[selectedDay];
    if (!sourceRanges || sourceRanges.length === 0) return;

    const sourceDayHours = hours.find((h) => h.weekday === selectedDay);
    if (!sourceDayHours) return;

    const sourceOpenHour = parseInt(sourceDayHours.open_time.slice(0, 2));
    const sourceCloseHour = parseInt(sourceDayHours.close_time.slice(0, 2));

    const updated: Record<number, TimeRange[]> = {};

    for (let i = 0; i < 7; i++) {
      const dayHours = hours.find((h) => h.weekday === i);
      if (dayHours && !dayHours.is_closed) {
        const targetOpenHour = parseInt(dayHours.open_time.slice(0, 2));
        const targetCloseHour = parseInt(dayHours.close_time.slice(0, 2));

        const adjustedRanges = sourceRanges.map((range, index) => {
          let startHour = parseInt(range.start_time.slice(0, 2));
          let endHour = parseInt(range.end_time.slice(0, 2));

          if (index === 0) {
            const offsetFromOpen = startHour - sourceOpenHour;
            startHour = targetOpenHour + offsetFromOpen;
            if (startHour > targetOpenHour) {
              startHour = targetOpenHour;
            }
          }

          if (index === sourceRanges.length - 1) {
            const offsetFromClose = sourceCloseHour - endHour;
            endHour = targetCloseHour - offsetFromClose;
            if (endHour < targetCloseHour) {
              endHour = targetCloseHour;
            }
          }

          startHour = Math.max(startHour, targetOpenHour);
          endHour = Math.min(endHour, targetCloseHour);

          if (startHour >= endHour) {
            return null;
          }

          return {
            ...range,
            start_time: `${startHour.toString().padStart(2, '0')}:00:00`,
            end_time: `${endHour.toString().padStart(2, '0')}:00:00`,
          };
        }).filter((r): r is TimeRange => r !== null);

        if (adjustedRanges.length > 0) {
          updated[i] = adjustedRanges;
        } else {
          updated[i] = createDefaultPeriods(targetOpenHour, targetCloseHour);
        }
      } else {
        updated[i] = [];
      }
    }

    setDayRanges(updated);
  };

  // Save pricing settings
  const handleSavePricing = async () => {
    if (!club) return;
    setSavingPricing(true);
    setMessage('');

    try {
      // First update slot durations
      const updatedClub = await updateClub(club.id, {
        slot_durations: slotDurations,
      });
      setClub({ ...club, ...updatedClub });

      // Delete all existing pricing rules
      for (const rule of pricingRules) {
        await deletePricingRule(rule.id);
      }

      // Create new pricing rules based on type
      const newRules: PricingRule[] = [];

      if (pricingType === 'fixed') {
        // Create a single rule for all days (weekday = null)
        const rule = await createPricingRule(club.id, {
          start_time: '00:00:00',
          end_time: '23:59:00',
          price_total: Math.round(fixedPrice * 100),
          currency: 'EUR',
        });
        newRules.push(rule);
      } else {
        // Create dynamic rules for each day
        for (let weekday = 0; weekday < 7; weekday++) {
          const ranges = dayRanges[weekday] || [];
          for (const range of ranges) {
            const rule = await createPricingRule(club.id, {
              weekday,
              start_time: range.start_time,
              end_time: range.end_time,
              price_total: Math.round(range.price * 100),
              currency: 'EUR',
            });
            newRules.push(rule);
          }
        }
      }

      setPricingRules(newRules);
      setMessage('Pricing settings saved!');
    } catch (error) {
      console.error('Error saving pricing:', error);
      setMessage('Error saving pricing settings');
    } finally {
      setSavingPricing(false);
      setTimeout(() => setMessage(''), 3000);
    }
  };

  // Computed values for current day
  const timeOptionsForSelectedDay = useMemo(() => getTimeOptionsForDay(selectedDay), [selectedDay, hours]);
  const selectedDayHours = useMemo(() => hours.find((h) => h.weekday === selectedDay), [selectedDay, hours]);
  const currentDayCoverage = useMemo(() => validateDayCoverage(selectedDay, dayRanges[selectedDay] || []), [selectedDay, dayRanges, hours]);
  const currentDayOverlaps = useMemo(() => checkOverlaps(dayRanges[selectedDay] || []), [selectedDay, dayRanges]);

  if (loading) {
    return (
      <div className="h-full">
        <Header title="Settings" />
        <div className="p-6">
          <p className="text-text-secondary">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <Header title="Settings" />

      <div className="p-6 max-w-4xl">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {(['venue', 'hours', 'pricing'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'px-4 py-2 rounded-lg font-medium transition-colors',
                activeTab === tab
                  ? 'bg-primary text-white'
                  : 'bg-background-secondary text-text-secondary hover:text-text'
              )}
            >
              {tab === 'venue' ? 'Venue Info' : tab === 'hours' ? 'Operating Hours' : 'Pricing'}
            </button>
          ))}
        </div>

        {/* Message */}
        {message && (
          <div className={cn(
            'mb-4 p-3 rounded-lg text-sm',
            message.includes('Error') ? 'bg-error/10 text-error' : 'bg-secondary/10 text-secondary'
          )}>
            {message}
          </div>
        )}

        {/* Venue Info Tab */}
        {activeTab === 'venue' && (
          <Card>
            <h2 className="text-lg font-semibold text-text mb-4">Venue Information</h2>
            <div className="space-y-4">
              <Input
                label="Venue Name"
                value={clubData.name || ''}
                onChange={(e) => setClubData((prev) => ({ ...prev, name: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Phone"
                  type="tel"
                  value={clubData.phone || ''}
                  onChange={(e) => setClubData((prev) => ({ ...prev, phone: e.target.value }))}
                />
                <Input
                  label="Email"
                  type="email"
                  value={clubData.email || ''}
                  onChange={(e) => setClubData((prev) => ({ ...prev, email: e.target.value }))}
                />
              </div>
              <Input
                label="Address"
                value={clubData.address || ''}
                onChange={(e) => setClubData((prev) => ({ ...prev, address: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="City"
                  value={clubData.city || ''}
                  onChange={(e) => setClubData((prev) => ({ ...prev, city: e.target.value }))}
                />
                <Input
                  label="Country"
                  value={clubData.country || ''}
                  onChange={(e) => setClubData((prev) => ({ ...prev, country: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">Description</label>
                <textarea
                  value={clubData.description || ''}
                  onChange={(e) => setClubData((prev) => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-text placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                  placeholder="Describe your venue..."
                />
              </div>
              <Input
                label="Website"
                type="url"
                placeholder="https://"
                value={clubData.website || ''}
                onChange={(e) => setClubData((prev) => ({ ...prev, website: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Facebook URL"
                  placeholder="https://facebook.com/..."
                  value={clubData.facebook_url || ''}
                  onChange={(e) => setClubData((prev) => ({ ...prev, facebook_url: e.target.value }))}
                />
                <Input
                  label="Instagram URL"
                  placeholder="https://instagram.com/..."
                  value={clubData.instagram_url || ''}
                  onChange={(e) => setClubData((prev) => ({ ...prev, instagram_url: e.target.value }))}
                />
              </div>
              <div className="pt-4">
                <Button onClick={handleSaveVenue} loading={saving}>
                  <Save className="w-4 h-4 mr-2" />
                  Save Venue Info
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Operating Hours Tab */}
        {activeTab === 'hours' && (
          <Card>
            <h2 className="text-lg font-semibold text-text mb-4">Operating Hours</h2>
            <div className="space-y-3">
              {DAYS_ORDER.map((weekday) => {
                const h = hours.find((hour) => hour.weekday === weekday)!;
                return (
                  <div
                    key={weekday}
                    className={cn(
                      'flex items-center gap-4 p-3 rounded-lg border transition-colors',
                      h.is_closed
                        ? 'bg-background-tertiary border-border'
                        : 'bg-background-secondary border-border'
                    )}
                  >
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!h.is_closed}
                        onChange={(e) => updateHour(weekday, 'is_closed', !e.target.checked)}
                        className="w-5 h-5 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer"
                      />
                      <span
                        className={cn(
                          'w-24 font-medium',
                          h.is_closed ? 'text-text-tertiary' : 'text-text'
                        )}
                      >
                        {DAYS[weekday]}
                      </span>
                    </label>

                    {!h.is_closed ? (
                      <>
                        <select
                          value={h.open_time}
                          onChange={(e) => updateHour(weekday, 'open_time', e.target.value)}
                          className="px-3 py-2 bg-background border border-border rounded-md text-text"
                        >
                          {TIME_OPTIONS.map((time) => (
                            <option key={time} value={time}>
                              {time}
                            </option>
                          ))}
                        </select>

                        <span className="text-text-secondary">to</span>

                        <select
                          value={h.close_time}
                          onChange={(e) => updateHour(weekday, 'close_time', e.target.value)}
                          className="px-3 py-2 bg-background border border-border rounded-md text-text"
                        >
                          {TIME_OPTIONS.map((time) => (
                            <option key={time} value={time}>
                              {time}
                            </option>
                          ))}
                        </select>
                      </>
                    ) : (
                      <span className="text-text-tertiary text-sm">Closed</span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="pt-6">
              <Button onClick={handleSaveHours} loading={saving}>
                <Save className="w-4 h-4 mr-2" />
                Save Operating Hours
              </Button>
            </div>
          </Card>
        )}

        {/* Pricing Tab */}
        {activeTab === 'pricing' && (
          <div className="space-y-6">
            {/* Slot Duration Selection */}
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-5 h-5 text-primary" />
                <h3 className="font-semibold text-text">Slot Durations</h3>
              </div>
              <p className="text-sm text-text-secondary mb-4">
                Select the booking durations you want to offer. You can select multiple options.
              </p>

              <div className="flex gap-3">
                {DURATION_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleDurationToggle(option.value)}
                    className={cn(
                      'flex-1 py-4 px-6 rounded-lg border-2 transition-all font-medium',
                      slotDurations.includes(option.value)
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background-secondary text-text-secondary hover:border-primary/50'
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </Card>

            {/* Pricing Section */}
            <Card>
              <h3 className="text-lg font-semibold text-text mb-4">Set Pricing</h3>

              {/* Pricing Type Toggle */}
              <div className="flex gap-4 mb-6">
                <button
                  onClick={() => setPricingType('fixed')}
                  className={cn(
                    'flex-1 p-4 rounded-lg border-2 transition-colors text-left',
                    pricingType === 'fixed'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  )}
                >
                  <div className="font-medium text-text mb-1">Fixed Price</div>
                  <div className="text-sm text-text-secondary">
                    Same price for all time slots
                  </div>
                </button>

                <button
                  onClick={() => {
                    setPricingType('dynamic');
                    // Initialize day ranges if empty
                    if (Object.keys(dayRanges).length === 0) {
                      initializeDayRanges(hours);
                    }
                  }}
                  className={cn(
                    'flex-1 p-4 rounded-lg border-2 transition-colors text-left',
                    pricingType === 'dynamic'
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  )}
                >
                  <div className="font-medium text-text mb-1">Dynamic Pricing</div>
                  <div className="text-sm text-text-secondary">
                    Different prices based on time and day
                  </div>
                </button>
              </div>

              {pricingType === 'fixed' ? (
                <div className="p-4 bg-background-secondary rounded-lg">
                  <div className="flex items-center gap-2 mb-4">
                    <Info className="w-4 h-4 text-primary" />
                    <span className="text-sm text-text-secondary">
                      This price applies to all booking slots
                    </span>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary">
                        &euro;
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={fixedPrice}
                        onChange={(e) => setFixedPrice(Number(e.target.value))}
                        className="w-32 pl-8 pr-4 py-3 bg-background border border-border rounded-md text-xl font-semibold text-text focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                    <span className="text-text-secondary">per hour (60 min)</span>
                  </div>
                </div>
              ) : (
                <div>
                  {/* Day Selector */}
                  <div className="flex gap-2 mb-4">
                    {DAYS_ORDER.map((weekday) => {
                      const closed = isDayClosed(weekday);
                      const { covered } = validateDayCoverage(weekday, dayRanges[weekday] || []);
                      const hasOverlaps = checkOverlaps(dayRanges[weekday] || []).length > 0;
                      return (
                        <button
                          key={weekday}
                          onClick={() => !closed && setSelectedDay(weekday)}
                          disabled={closed}
                          className={cn(
                            'px-4 py-2 rounded-lg font-medium transition-colors relative',
                            closed
                              ? 'bg-background-tertiary text-text-tertiary cursor-not-allowed'
                              : selectedDay === weekday
                                ? 'bg-primary text-white'
                                : 'bg-background-secondary text-text-secondary hover:bg-primary/10'
                          )}
                        >
                          {DAY_LABELS[weekday]}
                          {!closed && hasOverlaps && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-error rounded-full" />
                          )}
                          {!closed && !hasOverlaps && !covered && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-warning rounded-full" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-4 bg-background-secondary rounded-lg">
                    {isDayClosed(selectedDay) ? (
                      <div className="text-center py-8 text-text-tertiary">
                        This day is closed
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <span className="font-medium text-text">
                              {DAYS[selectedDay]} Pricing
                            </span>
                            {selectedDayHours && (
                              <span className="ml-2 text-sm text-text-secondary">
                                ({selectedDayHours.open_time} - {selectedDayHours.close_time})
                              </span>
                            )}
                          </div>
                          <button
                            onClick={copyToAllDays}
                            className="text-sm text-primary hover:text-primary-dark transition-colors"
                          >
                            Copy to all open days
                          </button>
                        </div>

                        <div className="space-y-3">
                          {dayRanges[selectedDay]?.map((range, index) => (
                            <div key={index} className="flex items-center gap-3">
                              <select
                                value={range.start_time.slice(0, 5)}
                                onChange={(e) => handleRangeChange(index, 'start_time', e.target.value)}
                                className="px-3 py-2 bg-background border border-border rounded-md text-text"
                              >
                                {timeOptionsForSelectedDay.map((time) => (
                                  <option key={time} value={time}>
                                    {time}
                                  </option>
                                ))}
                              </select>

                              <span className="text-text-secondary">to</span>

                              <select
                                value={range.end_time.slice(0, 5)}
                                onChange={(e) => handleRangeChange(index, 'end_time', e.target.value)}
                                className="px-3 py-2 bg-background border border-border rounded-md text-text"
                              >
                                {timeOptionsForSelectedDay.map((time) => (
                                  <option key={time} value={time}>
                                    {time}
                                  </option>
                                ))}
                              </select>

                              <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary text-sm">
                                  &euro;
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={range.price}
                                  onChange={(e) => handleRangeChange(index, 'price', e.target.value)}
                                  className="w-20 pl-7 pr-2 py-2 bg-background border border-border rounded-md text-text focus:outline-none focus:ring-2 focus:ring-primary"
                                />
                              </div>

                              {(dayRanges[selectedDay]?.length || 0) > 1 && (
                                <button
                                  onClick={() => handleRemoveRange(index)}
                                  className="p-2 text-text-secondary hover:text-error hover:bg-error/10 rounded-lg transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        <button
                          onClick={handleAddRange}
                          className="mt-4 flex items-center gap-2 text-sm text-primary hover:text-primary-dark transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          Add time range
                        </button>

                        {/* Overlap warning for current day */}
                        {currentDayOverlaps.length > 0 && (
                          <div className="flex items-start gap-2 p-3 bg-error/10 rounded-md mt-4">
                            <AlertTriangle className="w-4 h-4 text-error flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-error">
                              <span className="font-medium">Overlapping time slots: </span>
                              {currentDayOverlaps.join(', ')}
                            </div>
                          </div>
                        )}

                        {/* Coverage warning for current day */}
                        {currentDayOverlaps.length === 0 && !currentDayCoverage.covered && (
                          <div className="flex items-start gap-2 p-3 bg-warning/10 rounded-md mt-4">
                            <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
                            <div className="text-sm text-warning">
                              <span className="font-medium">Uncovered hours: </span>
                              {currentDayCoverage.gaps.join(', ')}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-6">
                <Button onClick={handleSavePricing} loading={savingPricing}>
                  <Save className="w-4 h-4 mr-2" />
                  Save Pricing Settings
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
