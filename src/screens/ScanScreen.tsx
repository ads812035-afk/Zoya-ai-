import { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Sparkles, Square, Volume2, X } from 'lucide-react';

interface ScanScreenProps {
  speakingId: string | null;
  onSpeakResult: (text: string) => void;
  onStopSpeaking: () => void;
  onAnalyzeImage: (prompt: string, imageBase64: string, mimeType: string) => Promise<string>;
}

function fileToBase64(file: File): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      if (comma === -1) {
        reject(new Error('Could not read image file.'));
        return;
      }
      resolve({
        base64: result.slice(comma + 1),
        mimeType: file.type || 'image/jpeg',
        dataUrl: result,
      });
    };
    reader.onerror = () => reject(new Error('Failed to load image.'));
    reader.readAsDataURL(file);
  });
}

export function ScanScreen({
  speakingId,
  onSpeakResult,
  onStopSpeaking,
  onAnalyzeImage,
}: ScanScreenProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [prompt, setPrompt] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 4.5 * 1024 * 1024) {
      setError('Please pick an image smaller than 4.5 MB.');
      return;
    }
    setError(null);
    setResult(null);
    try {
      const loaded = await fileToBase64(file);
      setPreview(loaded.dataUrl);
      setImageBase64(loaded.base64);
      setMimeType(loaded.mimeType);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read image.');
    }
  };

  const handleAnalyze = async () => {
    if (!imageBase64) return;
    setLoading(true);
    setError(null);
    try {
      const text = await onAnalyzeImage(
        prompt.trim() || 'Explain what is in this image clearly and highlight key details.',
        imageBase64,
        mimeType
      );
      setResult(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 pb-28 lg:pb-10">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033]">Smart Scan</h1>
        <p className="mt-0.5 text-sm text-[#5A6782]">
          Upload or snap any photo—Zoya understands text, notes, objects, and more.
        </p>
      </div>

      <div className="neu-card rounded-[28px] p-5">
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void pickFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            void pickFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {preview ? (
          <div className="relative overflow-hidden rounded-2xl bg-[#0E1018]">
            <img
              src={preview}
              alt="Selected image for Zoya scan"
              className="max-h-72 w-full object-contain"
            />
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setImageBase64(null);
                setResult(null);
              }}
              aria-label="Remove image"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="neu-inset flex flex-col items-center justify-center gap-4 rounded-2xl px-6 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#FF4D8D] shadow-sm">
              <ImagePlus className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-[#374151]">
              Capture with camera or choose from gallery
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="neu-pink-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-xs font-semibold"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                Camera
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="neu-btn inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-xs font-semibold text-[#172033]"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                Gallery
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about this image (English, Hindi, or Bengali)..."
            aria-label="Question about image"
            className="neu-inset min-h-[44px] flex-1 rounded-xl px-4 text-sm text-[#172033] outline-none focus:ring-2 focus:ring-[#FF4D8D]/40"
          />
          <button
            type="button"
            disabled={!imageBase64 || loading}
            onClick={() => void handleAnalyze()}
            className="neu-pink-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-6 text-xs font-semibold disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Scanning…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Analyze
              </>
            )}
          </button>
        </div>

        {error ? (
          <p role="alert" className="mt-3 rounded-xl bg-[#FEE2E2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
            {error}
          </p>
        ) : null}
      </div>

      {result ? (
        <div className="neu-card animate-fade-up rounded-[28px] p-5">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#172033]">
              Zoya&apos;s Insight
            </h2>
            <button
              type="button"
              onClick={() =>
                speakingId === 'scan-result' ? onStopSpeaking() : onSpeakResult(result)
              }
              aria-label={
                speakingId === 'scan-result' ? 'Stop Maya voice' : 'Listen with Maya voice'
              }
              className={`neu-btn inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                speakingId === 'scan-result' ? 'text-[#FF4D8D]' : 'text-[#172033]'
              }`}
            >
              {speakingId === 'scan-result' ? (
                <>
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  Stop
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#FF4D8D]" aria-hidden="true" />
                  Listen
                </>
              )}
            </button>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#2C364D]">
            {result}
          </p>
        </div>
      ) : null}
    </div>
  );
}
