import React, { useState, useEffect } from 'react';
import { X, Camera, Type, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { MealEntry, MealType } from '../../shared/types/nutrition';
import { UserSettings } from '../../shared/types/settings';
import { getTranslation, getMealNames } from '../../shared/i18n';
import { processMealImage } from './PhotoProcessor';
import { buildMealExtractionPrompt } from './parserPrompt';
import { geminiService } from '../../shared/services/geminiService';
import { determineCurrentMealType } from '../advisor/advisorPrompt';
import { useSubscription } from '../subscription/SubscriptionContext';
import { MealPhotoPicker } from './MealPhotoPicker';

interface QuickLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onParsedSuccess: (partialMeal: Partial<MealEntry>) => void;
  settings: UserSettings;
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  isOpen,
  onClose,
  onParsedSuccess,
  settings,
}) => {
  const { canPerformAction, recordAction, getModelForAction, openTierModal } = useSubscription();
  const [tab, setTab] = useState<'photo' | 'text'>('photo');
  const [textInput, setTextInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const currentHour = new Date().getHours() + new Date().getMinutes() / 60;
  const initialMealType = determineCurrentMealType(currentHour).type;
  const [mealType, setMealType] = useState<MealType>(initialMealType);

  const photoCheck = canPerformAction('photo');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isOpen) return null;
  const t = getTranslation(settings.language);
  const mealNames = getMealNames(settings.language);

  const handleClose = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setLoading(false);
    setLoadingMsg(null);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setError(null);
    }
  };

  const handleAnalyze = async () => {
    if (tab === 'photo' && !selectedFile) {
      setError(t.logger.photoRequired);
      return;
    }
    if (tab === 'photo' && !photoCheck.allowed) {
      setError(photoCheck.reason || 'Limite de fotos diário atingido.');
      openTierModal();
      return;
    }
    if (tab === 'text' && !textInput.trim()) {
      setError(t.logger.textRequired);
      return;
    }

    setLoading(true);
    setLoadingMsg(t.logger.analyzing);
    setError(null);

    // Dynamic progress notification if inference takes more than 4s
    const slowTimer = setTimeout(() => {
      setLoadingMsg('A calcular calorias e macronutrientes...');
    }, 4000);

    try {
      let imagePayload: { base64: string; mimeType: string } | undefined;
      if (tab === 'photo' && selectedFile) {
        imagePayload = await processMealImage(selectedFile);
      }

      const prompt = buildMealExtractionPrompt(
        tab === 'text' ? textInput : 'Analise os alimentos e quantidades nesta fotografia.',
        mealType
      );

      const modelToUse = getModelForAction(tab === 'photo' ? 'photo' : 'chat', settings.activeModel);

      const response = await geminiService.generateContent({
        prompt,
        image: imagePayload,
        preferredModel: modelToUse,
        responseMimeType: 'application/json',
      });

      let cleanedJson = response.data.trim();
      if (cleanedJson.startsWith('```')) {
        cleanedJson = cleanedJson.replace(/^```json\s*/, '').replace(/^```\s*/, '').replace(/```$/, '').trim();
      }
      const jsonMatch = cleanedJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cleanedJson = jsonMatch[0];
      }

      if (!cleanedJson) {
        throw new Error('Não foi possível extrair dados nutricionais da resposta.');
      }

      const parsedData = JSON.parse(cleanedJson);
      if (tab === 'photo') {
        recordAction('photo');
      }
      onParsedSuccess(parsedData);
      handleClose();
    } catch (err: unknown) {
      console.error('Gemini extraction error', err);
      setError(err instanceof Error ? err.message : t.logger.genericError);
    } finally {
      clearTimeout(slowTimer);
      setLoading(false);
      setLoadingMsg(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-neutral-800 bg-neutral-950/60">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-neutral-100">{t.logger.quickLogTitle}</h2>
          </div>
          <button onClick={handleClose} className="p-1.5 text-neutral-400 hover:text-neutral-100 rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab switchers: Photo vs Text */}
        <div className="grid grid-cols-2 p-1.5 bg-neutral-950 border-b border-neutral-800 text-xs">
          <button
            type="button"
            onClick={() => setTab('photo')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-medium transition-all ${
              tab === 'photo'
                ? 'bg-neutral-900 text-emerald-400 shadow-sm border border-neutral-800'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{t.logger.photoTab}</span>
            {photoCheck.limit !== Infinity && (
              <span className="text-[10px] font-mono opacity-80">
                ({photoCheck.remaining}/{photoCheck.limit})
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('text')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-medium transition-all ${
              tab === 'text'
                ? 'bg-neutral-900 text-emerald-400 shadow-sm border border-neutral-800'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            <span>{t.logger.textTab}</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Meal Type selection */}
          <div>
            <label className="text-[11px] font-semibold text-neutral-400 uppercase">
              {t.logger.mealTypeLabel}
            </label>
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-200 mt-1 focus:border-emerald-500 focus:outline-none"
            >
              {Object.entries(mealNames).map(([type, label]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* Photo Tab Content */}
          {tab === 'photo' && (
            <MealPhotoPicker
              previewUrl={previewUrl}
              onFileChange={handleFileChange}
              changePhotoLabel={t.logger.changePhoto}
              uploadPromptLabel={t.logger.photoUploadPrompt}
              uploadSubLabel={t.logger.photoUploadSub}
            />
          )}

          {/* Text Tab Content */}
          {tab === 'text' && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-neutral-400 uppercase">
                {t.logger.whatDidYouEat}
              </label>
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t.logger.textPlaceholder}
                rows={4}
                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl p-3 text-xs text-neutral-100 placeholder-neutral-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-neutral-800 bg-neutral-950/80 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-neutral-200 cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={handleAnalyze}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-md shadow-emerald-950/50 transition-all active:scale-95 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{loadingMsg || t.logger.analyzing}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.logger.analyzeBtn}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
