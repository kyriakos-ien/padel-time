import { useState } from 'react';
import { Save } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import { ImageUpload } from '../ui/ImageUpload';
import AddressAutocomplete from '../ui/AddressAutocomplete';
import { useAuthStore } from '../../store/auth';
import { toast } from '../../store/toast';
import { updateClub } from '../../api/settings';
import { uploadClubImage } from '../../api/clubs';
import { isValidEmail, getPhoneError } from '../../utils/validation';
import type { Club, PlaceDetails } from '../../types';

interface VenueSettingsProps {
  clubData: Partial<Club>;
  onClubDataChange: (data: Partial<Club>) => void;
}

export default function VenueSettings({ clubData, onClubDataChange }: VenueSettingsProps) {
  const { club, setClub } = useAuthStore();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);

  const handlePlaceSelect = (details: PlaceDetails) => {
    onClubDataChange({
      ...clubData,
      address: details.address,
      city: details.city,
      country: details.country,
      latitude: details.latitude,
      longitude: details.longitude,
    });
  };

  const handleSaveVenue = async () => {
    if (!club) return;

    if (clubData.email && !isValidEmail(clubData.email)) {
      toast.error('Please enter a valid email address');
      return;
    }

    const phoneError = getPhoneError(clubData.phone || '');
    if (clubData.phone && phoneError) {
      toast.error(phoneError);
      return;
    }

    setSaving(true);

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
        ...(clubData.latitude != null && clubData.longitude != null
          ? { latitude: clubData.latitude, longitude: clubData.longitude }
          : {}),
      });
      setClub({ ...club, ...updatedClub });

      // Update the React Query cache with new data to prevent stale data overwriting form
      queryClient.setQueryData(['club-details', club.id], updatedClub);

      toast.success('Venue settings saved!');
    } catch {
      toast.error('Error saving venue settings');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (file: File, type: 'logo' | 'banner') => {
    if (!club) return;
    const setUploading = type === 'logo' ? setUploadingLogo : setUploadingBanner;
    setUploading(true);
    try {
      const url = await uploadClubImage(club.id, file, type);
      const field = type === 'logo' ? 'logo_url' : 'banner_url';
      onClubDataChange({ ...clubData, [field]: url });
      setClub({ ...club, [field]: url });
      queryClient.setQueryData(['club-details', club.id], { ...club, [field]: url });
      toast.success(`${type === 'logo' ? 'Logo' : 'Banner'} uploaded!`);
    } catch {
      toast.error(`Failed to upload ${type}`);
    } finally {
      setUploading(false);
    }
  };

  const handleImageRemove = async (type: 'logo' | 'banner') => {
    if (!club) return;
    const field = type === 'logo' ? 'logo_url' : 'banner_url';
    try {
      const updated = await updateClub(club.id, { [field]: null });
      onClubDataChange({ ...clubData, [field]: null });
      setClub({ ...club, ...updated });
      queryClient.setQueryData(['club-details', club.id], { ...club, ...updated });
      toast.success(`${type === 'logo' ? 'Logo' : 'Banner'} removed`);
    } catch {
      toast.error(`Failed to remove ${type}`);
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-text mb-4">Venue Information</h2>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <ImageUpload
            label="Club Logo"
            currentUrl={clubData.logo_url}
            onUpload={(file) => handleImageUpload(file, 'logo')}
            onRemove={() => handleImageRemove('logo')}
            loading={uploadingLogo}
            aspectRatio="square"
          />
          <ImageUpload
            label="Banner Image"
            currentUrl={clubData.banner_url}
            onUpload={(file) => handleImageUpload(file, 'banner')}
            onRemove={() => handleImageRemove('banner')}
            loading={uploadingBanner}
            aspectRatio="wide"
          />
        </div>
        <Input
          label="Venue Name"
          value={clubData.name || ''}
          onChange={(e) => onClubDataChange({ ...clubData, name: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Phone"
            type="tel"
            value={clubData.phone || ''}
            onChange={(e) => onClubDataChange({ ...clubData, phone: e.target.value })}
          />
          <Input
            label="Email"
            type="email"
            value={clubData.email || ''}
            onChange={(e) => onClubDataChange({ ...clubData, email: e.target.value })}
          />
        </div>
        <AddressAutocomplete
          label="Address"
          value={clubData.address || ''}
          onChange={(value) => onClubDataChange({ ...clubData, address: value })}
          onPlaceSelect={handlePlaceSelect}
          placeholder="Start typing an address..."
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="City"
            value={clubData.city || ''}
            onChange={(e) => onClubDataChange({ ...clubData, city: e.target.value })}
          />
          <Input
            label="Country"
            value={clubData.country || ''}
            onChange={(e) => onClubDataChange({ ...clubData, country: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-text mb-1.5">Description</label>
          <textarea
            value={clubData.description || ''}
            onChange={(e) => onClubDataChange({ ...clubData, description: e.target.value })}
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
          onChange={(e) => onClubDataChange({ ...clubData, website: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Facebook URL"
            placeholder="https://facebook.com/..."
            value={clubData.facebook_url || ''}
            onChange={(e) => onClubDataChange({ ...clubData, facebook_url: e.target.value })}
          />
          <Input
            label="Instagram URL"
            placeholder="https://instagram.com/..."
            value={clubData.instagram_url || ''}
            onChange={(e) => onClubDataChange({ ...clubData, instagram_url: e.target.value })}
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
  );
}
