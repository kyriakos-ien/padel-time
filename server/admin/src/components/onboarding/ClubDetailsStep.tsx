import { useState, useEffect } from 'react';
import Input from '../ui/Input';
import Button from '../ui/Button';
import CountrySelect from '../ui/CountrySelect';
import PhoneInput from '../ui/PhoneInput';
import AddressAutocomplete from '../ui/AddressAutocomplete';
import { useAuthStore } from '../../store/auth';
import { isValidEmail, getPhoneError } from '../../utils/validation';
import type { CreateClubData, PlaceDetails } from '../../types';
import type { Country } from '../../utils/countries';

interface ClubDetailsStepProps {
  data: Partial<CreateClubData>;
  onUpdate: (data: Partial<CreateClubData>) => void;
  onNext: () => void;
}

export default function ClubDetailsStep({ data, onUpdate, onNext }: ClubDetailsStepProps) {
  const { user } = useAuthStore();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [addressSelected, setAddressSelected] = useState(!!data.latitude);

  // Pre-populate email from user on mount
  useEffect(() => {
    if (user?.email && !data.email) {
      onUpdate({ email: user.email });
    }
  }, [user?.email]);

  const handleChange = (field: keyof CreateClubData, value: string) => {
    onUpdate({ [field]: value });
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleCountryChange = (country: Country) => {
    onUpdate({ country: country.name });
    if (errors.country) {
      setErrors((prev) => ({ ...prev, country: '' }));
    }
  };

  const handlePlaceSelect = (details: PlaceDetails) => {
    onUpdate({
      address: details.address,
      city: details.city,
      postal_code: details.postal_code.replace(/\s/g, ''),
      country: details.country,
      latitude: details.latitude,
      longitude: details.longitude,
    });
    setAddressSelected(true);
    setErrors((prev) => ({
      ...prev,
      address: '',
      city: '',
      postal_code: '',
      country: '',
    }));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!data.name?.trim()) newErrors.name = 'Club name is required';
    if (!data.description?.trim()) newErrors.description = 'Description is required';
    if (!data.phone?.trim()) newErrors.phone = 'Phone number is required';
    if (!data.email?.trim()) {
      newErrors.email = 'Email is required';
    } else if (!isValidEmail(data.email)) {
      newErrors.email = 'Invalid email format';
    }
    if (data.phone) {
      const phoneErr = getPhoneError(data.phone);
      if (phoneErr) newErrors.phone = phoneErr;
    }
    if (!data.address?.trim()) newErrors.address = 'Address is required';
    if (!data.city?.trim()) newErrors.city = 'City is required';
    if (!data.postal_code?.trim()) newErrors.postal_code = 'Postal code is required';
    if (!data.country?.trim()) newErrors.country = 'Country is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validate()) {
      onNext();
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-text mb-2">Club Details</h2>
      <p className="text-text-secondary mb-6">Tell us about your club</p>

      <div className="space-y-4">
        <Input
          label="Club Name"
          value={data.name || ''}
          onChange={(e) => handleChange('name', e.target.value)}
          placeholder="e.g., Padel Club Barcelona"
          error={errors.name}
          required
        />

        <div>
          <label className="block text-sm font-medium text-text mb-1">
            Description
            <span className="text-error ml-0.5">*</span>
          </label>
          <textarea
            className={`w-full px-4 py-2 bg-background-secondary border rounded-md text-text
              focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent
              transition-colors min-h-[100px] ${errors.description ? 'border-error' : 'border-border'}`}
            value={data.description || ''}
            onChange={(e) => handleChange('description', e.target.value)}
            placeholder="Describe your club, facilities, and what makes it special..."
          />
          {errors.description && (
            <p className="mt-1 text-sm text-error">{errors.description}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <PhoneInput
            label="Phone Number"
            value={data.phone || ''}
            onChange={(phone) => handleChange('phone', phone)}
            error={errors.phone}
            required
            placeholder="612 345 678"
          />

          <Input
            label="Email"
            type="email"
            value={data.email || user?.email || ''}
            onChange={(e) => handleChange('email', e.target.value)}
            placeholder="contact@yourclub.com"
            error={errors.email}
            required
          />
        </div>

        <AddressAutocomplete
          label="Address"
          value={data.address || ''}
          onChange={(value) => {
            handleChange('address', value);
            if (!value) setAddressSelected(false);
          }}
          onPlaceSelect={handlePlaceSelect}
          placeholder="Start typing your club address..."
          error={errors.address}
          required
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            label="City"
            value={data.city || ''}
            onChange={(e) => handleChange('city', e.target.value)}
            placeholder="Athens"
            error={errors.city}
            required
            disabled={addressSelected}
          />

          <Input
            label="Postal Code"
            value={data.postal_code || ''}
            onChange={(e) => handleChange('postal_code', e.target.value)}
            placeholder="10431"
            error={errors.postal_code}
            required
            disabled={addressSelected}
          />

          <CountrySelect
            label="Country"
            value={data.country || ''}
            onChange={handleCountryChange}
            error={errors.country}
            required
          />
        </div>

        <div className="pt-4 border-t border-border">
          <p className="text-sm text-text-secondary mb-4">Optional</p>

          <div className="space-y-4">
            <Input
              label="Website"
              type="url"
              value={data.website || ''}
              onChange={(e) => handleChange('website', e.target.value)}
              placeholder="https://yourclub.com"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Facebook Page"
                type="url"
                value={data.facebook_url || ''}
                onChange={(e) => handleChange('facebook_url', e.target.value)}
                placeholder="https://facebook.com/yourclub"
              />

              <Input
                label="Instagram Profile"
                type="url"
                value={data.instagram_url || ''}
                onChange={(e) => handleChange('instagram_url', e.target.value)}
                placeholder="https://instagram.com/yourclub"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end mt-8">
        <Button onClick={handleNext} size="lg">
          Next
        </Button>
      </div>
    </div>
  );
}
