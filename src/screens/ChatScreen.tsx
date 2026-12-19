import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Paperclip,
  Send,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { ActionCard } from '../components/ActionCard';
import type { AppLanguage, ChatMessageItem } from '../types/zoya';

interface ChatScreenProps {
  messages: ChatMessageItem[];
  isThinking: boolean;
  errorMessage: string | null;
  language: AppLanguage;
  speakingId: string | null;
  onSpeakMessage: (id: string, text: string) => void;
  onStopSpeaking: () => void;
  onSendMessage: (text: string, imageFile?: File) => void;
  onOpenTasks?: () => void;
  onOpenReminders?: () => void;
  onClearHistory: () => void;
  onDismissError: () => void;
}

export function ChatScreen({
  messages,
  isThinking,
  errorMessage,
  language,
  speakingId,
  onSpeakMessage,
  onStopSpeaking,
  onSendMessage,
  onOpenTasks,
  onOpenReminders,
  onClearHistory,
  onDismissError,
}: ChatScreenProps) {
  const [input, setInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dictating, setDictating] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const handleFilePick = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const clearAttachment = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !selectedFile) return;
    onSendMessage(input.trim(), selectedFile ?? undefined);
    setInput('');
    clearAttachment();
  };

  const startDictation = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onstart: () => void;
      onend: () => void;
      onerror: () => void;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    };
    rec.lang = language === 'bn' ? 'bn-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => setDictating(true);
    rec.onend = () => setDictating(false);
    rec.onerror = () => setDictating(false);
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript;
      if (spoken) setInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.start();
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-11rem)] w-full max-w-3xl flex-col lg:h-[calc(100dvh-7.5rem)]">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033]">Chat</h1>
          <p className="text-xs text-[#5A6782]">
            English, Hindi &amp; Bengali · Powered by Gemini
          </p>
        </div>
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={onClearHistory}
            aria-label="Clear chat history"
            className="neu-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#5A6782] hover:text-[#DC2626]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        ) : null}
      </div>

      {/* Message List */}
      <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto pb-4 pr-1">
        {messages.length === 0 ? (
          <div className="neu-card mt-6 rounded-[28px] p-6 text-center">
            <h2 className="font-display text-lg font-semibold text-[#172033]">
              Hey! I&apos;m Zoya.
            </h2>
            <p className="mt-1.5 text-sm text-[#5A6782]">
              Ask anything in English, Hindi, or Bengali—or attach an image to analyze.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[
                'Plan my productive morning',
                'आज का कोई मोटिवेशनल कोट सुनाओ',
                'আজকের দিনের জন্য একটা সুন্দর টিপস দাও',
              ].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSendMessage(s)}
                  className="neu-btn min-h-[38px] rounded-xl px-3.5 text-xs font-medium text-[#374151]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-[22px] px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                m.role === 'user'
                  ? 'neu-pink-btn text-white'
                  : 'neu-card text-[#172033]'
              }`}
            >
              {m.imagePreview ? (
                <img
                  src={m.imagePreview}
                  alt="Attached upload"
                  className="mb-2 max-h-48 rounded-xl object-cover"
                />
              ) : m.hasImage ? (
                <p className="mb-1 text-[11px] opacity-80">Attached image</p>
              ) : null}
              <p className="whitespace-pre-wrap">{m.text}</p>
              {m.role === 'assistant' && m.actionCard ? (
                <ActionCard
                  action={m.actionCard}
                  compact
                  onOpenTasks={onOpenTasks}
                  onOpenReminders={onOpenReminders}
                />
              ) : null}
              {m.role === 'assistant' ? (
                <button
                  type="button"
                  onClick={() =>
                    speakingId === m.id ? onStopSpeaking() : onSpeakMessage(m.id, m.text)
                  }
                  aria-label={
                    speakingId === m.id ? 'Stop Maya voice' : 'Listen with Maya voice'
                  }
                  className={`mt-2 inline-flex items-center gap-1 text-[11px] font-medium transition-colors ${
                    speakingId === m.id
                      ? 'text-[#FF4D8D]'
                      : 'text-[#5A6782] hover:text-[#FF4D8D]'
                  }`}
                >
                  {speakingId === m.id ? (
                    <>
                      <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                      Stop Maya
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Listen
                    </>
                  )}
                </button>
              ) : null}
            </div>
          </div>
        ))}

        {isThinking ? (
          <div className="flex justify-start">
            <div className="neu-card inline-flex items-center gap-1.5 rounded-[22px] px-4 py-3 text-xs text-[#5A6782]">
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#FF4D8D]" />
              <span
                className="h-2 w-2 animate-bounce rounded-full bg-[#F5B942]"
                style={{ animationDelay: '0.12s' }}
              />
              <span
                className="h-2 w-2 animate-bounce rounded-full bg-[#FF85B3]"
                style={{ animationDelay: '0.24s' }}
              />
              <span className="ml-1">Zoya is thinking…</span>
            </div>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#B91C1C]"
          >
            <span className="flex-1">{errorMessage}</span>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss chat error"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <div ref={endRef} />
      </div>

      {/* Floating Input Bar */}
      <div className="pt-2">
        {previewUrl ? (
          <div className="mb-2 inline-flex items-center gap-2 rounded-2xl bg-white/90 p-1.5 shadow-sm">
            <img
              src={previewUrl}
              alt="Preview"
              className="h-12 w-12 rounded-xl object-cover"
            />
            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Remove attachment"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EDF3FB] text-[#47536C]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <form
          onSubmit={handleSubmit}
          className="neu-card flex items-center gap-1.5 rounded-full px-2.5 py-2"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              handleFilePick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach image"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#5A6782] hover:bg-[#EDF3FB]"
          >
            <Paperclip className="h-5 w-5" aria-hidden="true" />
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Zoya se kuch bhi poochho..."
            aria-label="Message Zoya"
            className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[#172033] placeholder:text-[#7E8AA3] focus:outline-none"
          />

          <button
            type="button"
            onClick={startDictation}
            aria-label="Voice dictation"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
              dictating
                ? 'bg-[#FFE4EC] text-[#FF4D8D]'
                : 'text-[#5A6782] hover:bg-[#EDF3FB]'
            }`}
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="submit"
            disabled={isThinking || (!input.trim() && !selectedFile)}
            aria-label="Send message"
            className="neu-pink-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
