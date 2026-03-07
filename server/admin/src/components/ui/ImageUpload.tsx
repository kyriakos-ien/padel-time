import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ImageUploadProps {
  label: string;
  currentUrl?: string | null;
  onUpload: (file: File) => void;
  onRemove?: () => void;
  loading?: boolean;
  accept?: string;
  maxSizeMB?: number;
  className?: string;
  aspectRatio?: 'square' | 'wide';
}

export function ImageUpload({
  label,
  currentUrl,
  onUpload,
  onRemove,
  loading = false,
  accept = 'image/png,image/jpeg,image/webp',
  maxSizeMB = 5,
  className,
  aspectRatio = 'square',
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`File must be under ${maxSizeMB}MB`);
      return;
    }

    setPreview(URL.createObjectURL(file));
    onUpload(file);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPreview(null);
    onRemove?.();
  };

  const displayUrl = preview || currentUrl;

  return (
    <div className={cn('w-full', className)}>
      <label className="block text-sm font-medium text-text mb-1">{label}</label>
      <div
        className={cn(
          'relative border-2 border-dashed border-border rounded-lg overflow-hidden cursor-pointer hover:border-primary transition-colors',
          aspectRatio === 'wide' ? 'aspect-[3/1]' : 'aspect-square w-32',
          loading && 'opacity-50 pointer-events-none'
        )}
        onClick={() => inputRef.current?.click()}
      >
        {displayUrl ? (
          <>
            <img src={displayUrl} alt={label} className="w-full h-full object-cover" />
            {onRemove && (
              <button
                type="button"
                onClick={handleRemove}
                className="absolute top-1 right-1 p-1 bg-black/60 rounded-full text-white hover:bg-black/80 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-text-tertiary">
            <Upload className="w-6 h-6 mb-1" />
            <span className="text-xs">Click to upload</span>
          </div>
        )}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
      {error && <p className="mt-1 text-sm text-error">{error}</p>}
    </div>
  );
}
