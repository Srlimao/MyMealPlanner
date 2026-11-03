import React, { useRef } from 'react';
import { Camera } from 'lucide-react';

interface MealPhotoPickerProps {
  previewUrl: string | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  changePhotoLabel: string;
  uploadPromptLabel: string;
  uploadSubLabel: string;
}

export const MealPhotoPicker: React.FC<MealPhotoPickerProps> = ({
  previewUrl,
  onFileChange,
  changePhotoLabel,
  uploadPromptLabel,
  uploadSubLabel,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleOpenPicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={onFileChange}
        className="hidden"
      />

      {previewUrl ? (
        <div className="relative rounded-xl overflow-hidden border border-neutral-800 max-h-56 bg-black flex items-center justify-center">
          <img src={previewUrl} alt="Meal preview" className="max-h-56 object-contain w-full" />
          <button
            type="button"
            onClick={handleOpenPicker}
            className="absolute bottom-2 right-2 bg-neutral-900/90 hover:bg-neutral-900 text-xs text-neutral-200 px-2.5 py-1 rounded-lg border border-neutral-700 cursor-pointer"
          >
            {changePhotoLabel}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleOpenPicker}
          className="w-full py-8 border-2 border-dashed border-neutral-800 hover:border-emerald-500/50 rounded-2xl flex flex-col items-center justify-center gap-2 bg-neutral-950/50 hover:bg-neutral-950 transition-colors group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-full bg-neutral-900 flex items-center justify-center text-neutral-400 group-hover:text-emerald-400 transition-colors">
            <Camera className="w-5 h-5" />
          </div>
          <span className="text-xs font-medium text-neutral-300">
            {uploadPromptLabel}
          </span>
          <span className="text-[10px] text-neutral-500">
            {uploadSubLabel}
          </span>
        </button>
      )}
    </div>
  );
};
