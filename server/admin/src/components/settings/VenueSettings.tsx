import { useState, useRef } from 'react';
import { Save, Upload, X, GripVertical, Loader2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Button from '../ui/Button';
import AddressAutocomplete from '../ui/AddressAutocomplete';
import { cn } from '../../utils/cn';
import { useAuthStore } from '../../store/auth';
import { toast } from '../../store/toast';
import { updateClub } from '../../api/settings';
import { useClubGallery } from '../../hooks/queries';
import { useUploadGalleryImage, useDeleteGalleryImage, useReorderGallery } from '../../hooks/mutations';
import { isValidEmail, getPhoneError } from '../../utils/validation';
import type { Club, PlaceDetails, GalleryImage } from '../../types';

interface VenueSettingsProps {
  clubData: Partial<Club>;
  onClubDataChange: (data: Partial<Club>) => void;
}

export default function VenueSettings({ clubData, onClubDataChange }: VenueSettingsProps) {
  const { club, setClub } = useAuthStore();
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  // Gallery
  const { data: gallery = [] } = useClubGallery(club?.id);
  const uploadMutation = useUploadGalleryImage(club?.id);
  const deleteMutation = useDeleteGalleryImage(club?.id);
  const reorderMutation = useReorderGallery(club?.id);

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
      queryClient.setQueryData(['club-details', club.id], updatedClub);
      toast.success('Venue settings saved!');
    } catch {
      toast.error('Error saving venue settings');
    } finally {
      setSaving(false);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !club) return;

    for (const file of Array.from(files)) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`${file.name} is too large (max 5MB)`);
        continue;
      }
      try {
        await uploadMutation.mutateAsync(file);
      } catch (err: any) {
        const msg = err?.response?.data?.error?.message || err?.response?.data?.error || err?.message || 'Unknown error';
        toast.error(`Failed to upload ${file.name}: ${msg}`);
        console.error('Gallery upload error:', err?.response?.data || err);
      }
    }
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleGalleryDelete = async (imageId: string) => {
    try {
      await deleteMutation.mutateAsync(imageId);
    } catch {
      toast.error('Failed to delete image');
    }
  };

  const handleDragStart = (imageId: string) => {
    setDraggedId(imageId);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) return;

    // Reorder locally then persist
    const ids = gallery.map(g => g.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);

    // Optimistic: update cache with new order
    const reordered = ids.map((id, i) => {
      const img = gallery.find(g => g.id === id)!;
      return { ...img, position: i };
    });
    queryClient.setQueryData(['gallery', club?.id], reordered);
  };

  const handleDragEnd = () => {
    if (!draggedId) return;
    const currentIds = gallery.map(g => g.id);
    setDraggedId(null);
    reorderMutation.mutate(currentIds);
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-text mb-4">Venue Information</h2>
      <div className="space-y-4">
        {/* Gallery */}
        <div>
          <label className="block text-sm font-medium text-text mb-2">Gallery</label>
          <p className="text-xs text-text-tertiary mb-3">Photos of your venue shown to players in the app. Drag to reorder.</p>
          <div className="flex flex-wrap gap-3">
            {gallery.map((img: GalleryImage) => (
              <div
                key={img.id}
                draggable
                onDragStart={() => handleDragStart(img.id)}
                onDragOver={(e) => handleDragOver(e, img.id)}
                onDragEnd={handleDragEnd}
                className={cn(
                  'relative group w-28 h-28 rounded-lg overflow-hidden border-2 cursor-grab active:cursor-grabbing transition-opacity',
                  draggedId === img.id ? 'opacity-40 border-primary' : 'border-border'
                )}
              >
                <img src={img.url} alt="" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors" />
                <button
                  type="button"
                  onClick={() => handleGalleryDelete(img.id)}
                  className="absolute top-1 right-1 p-1 bg-black/60 rounded-full text-white opacity-0 group-hover:opacity-100 hover:bg-black/80 transition-all"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <GripVertical className="absolute bottom-1 left-1 w-4 h-4 text-white/70 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            ))}
            {/* Upload button */}
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              disabled={uploadMutation.isPending}
              className={cn(
                'w-28 h-28 rounded-lg border-2 border-dashed border-border flex flex-col items-center justify-center gap-1',
                'text-text-tertiary hover:border-primary hover:text-primary transition-colors',
                uploadMutation.isPending && 'opacity-50 pointer-events-none'
              )}
            >
              {uploadMutation.isPending ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  <span className="text-[10px] font-medium">Add Photo</span>
                </>
              )}
            </button>
          </div>
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={handleGalleryUpload}
            className="hidden"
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
