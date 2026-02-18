import { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import VenueSettings from '../components/settings/VenueSettings';
import OperatingHoursSettings from '../components/settings/OperatingHoursSettings';
import PricingSettings from '../components/settings/PricingSettings';
import { useAuthStore } from '../store/auth';
import { useClubDetails, useOperatingHours, usePricingRules } from '../hooks/queries';
import { cn } from '../utils/cn';
import type { Club, OperatingHours, SlotDuration } from '../types';

const DEFAULT_HOURS: OperatingHours[] = Array.from({ length: 7 }, (_, i) => ({
  weekday: i,
  open_time: '09:00',
  close_time: '23:00',
  is_closed: false,
}));

export default function SettingsPage() {
  const { club } = useAuthStore();

  const { data: clubDetails, isLoading: detailsLoading } = useClubDetails(club?.id);
  const { data: hoursData, isLoading: hoursLoading } = useOperatingHours(club?.id);
  const { data: pricingRules, isLoading: pricingLoading } = usePricingRules(club?.id);

  const loading = detailsLoading || hoursLoading || pricingLoading;

  const [clubData, setClubData] = useState<Partial<Club>>({});
  const [hours, setHours] = useState<OperatingHours[]>(DEFAULT_HOURS);
  const [slotDurations, setSlotDurations] = useState<SlotDuration[]>([90]);
  const [activeTab, setActiveTab] = useState<'venue' | 'hours' | 'pricing'>('venue');

  // Sync React Query data into local state for editing
  useEffect(() => {
    if (clubDetails) {
      setClubData(clubDetails);
      if (clubDetails.slot_durations && clubDetails.slot_durations.length > 0) {
        setSlotDurations(clubDetails.slot_durations);
      }
    } else if (club && !detailsLoading) {
      // Fallback to auth store club data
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
    }
  }, [clubDetails, club, detailsLoading]);

  useEffect(() => {
    if (hoursData && hoursData.length > 0) {
      const convertedHours = Array.from({ length: 7 }, (_, weekday) => {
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
  }, [hoursData]);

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

      <div className="p-3 sm:p-6 max-w-4xl">
        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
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

        {activeTab === 'venue' && (
          <VenueSettings clubData={clubData} onClubDataChange={setClubData} />
        )}

        {activeTab === 'hours' && (
          <OperatingHoursSettings hours={hours} onHoursChange={setHours} />
        )}

        {activeTab === 'pricing' && (
          <PricingSettings
            key={JSON.stringify(pricingRules?.map(r => r.id) || [])}
            hours={hours}
            initialPricingRules={pricingRules || []}
            initialSlotDurations={slotDurations}
          />
        )}
      </div>
    </div>
  );
}
