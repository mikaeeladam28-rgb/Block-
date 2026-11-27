import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Download,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Square,
  Video,
  X,
} from 'lucide-react';

export interface ImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  base64: string;
}

interface SpeechRecognitionResultLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface CommandBarProps {
  onSubmit: (instruction: string, images: ImageAttachment[]) => Promise<boolean>;
  isLoading: boolean;
  queuedCount: number;
  feedback: { kind: 'info' | 'error'; text: string } | null;
  onDismissFeedback: () => void;
  isRecording: boolean;
  recordingSeconds: number;
  recordedVideoUrl: string | null;
  onToggleRecording: () => void;
  onDismissRecording: () => void;
  hasTimeline: boolean;
  onReplayTimeline: () => void;
}

const ACCEPTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

function readFileAsAttachment(
  file: File,
  id: string,
): Promise<ImageAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx < 0) {
        reject(new Error('Could not read image data.'));
        return;
      }
      const header = dataUrl.slice(0, commaIdx);
      const mimeMatch = /data:([^;]+);base64/i.exec(header);
      const rawMime = (mimeMatch?.[1] || file.type || 'image/png').toLowerCase();
      const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      const base64 = dataUrl.slice(commaIdx + 1);
      resolve({
        id,
        name: file.name,
        mimeType,
        dataUrl,
        base64,
      });
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function CommandBar({
  onSubmit,
  isLoading,
  queuedCount,
  feedback,
  onDismissFeedback,
  isRecording,
  recordingSeconds,
  recordedVideoUrl,
  onToggleRecording,
  onDismissRecording,
  hasTimeline,
  onReplayTimeline,
}: CommandBarProps) {
  const [value, setValue] = useState('');
  const [attachments, setAttachments] = useState<ImageAttachment[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const nextImageSeqRef = useRef(1);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxHeight = 128;
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${nextHeight}px`;
  }, [value, isExpanded, attachments.length]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleOpenFilePicker = () => {
    setLocalNotice(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const validFiles = files.filter((f) => {
      const typeOk = ACCEPTED_MIME_TYPES.has(f.type.toLowerCase());
      const extOk = /\.(png|jpe?g|webp)$/i.test(f.name);
      return typeOk || extOk;
    });

    if (validFiles.length < files.length) {
      setLocalNotice('Only PNG, JPG, JPEG, and WEBP images are supported.');
    } else {
      setLocalNotice(null);
    }

    if (validFiles.length === 0) return;

    const remainingSlots = Math.max(0, 6 - attachments.length);
    const chosen = validFiles.slice(0, remainingSlots);
    if (validFiles.length > remainingSlots) {
      setLocalNotice('You can attach up to 6 reference images per instruction.');
    }

    try {
      const loaded = await Promise.all(
        chosen.map((file) => {
          const id = `ref_${nextImageSeqRef.current++}`;
          return readFileAsAttachment(file, id);
        }),
      );
      setAttachments((prev) => [...prev, ...loaded]);
      setIsExpanded(true);
      textareaRef.current?.focus();
    } catch {
      setLocalNotice('Could not read one of the selected images.');
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleFormSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = value.trim();
    if (!trimmed && attachments.length === 0) return;
    setLocalNotice(null);
    const effectiveInstruction =
      trimmed || 'Apply the attached reference image(s) to the character.';
    const toSend = [...attachments];

    // Clear composer immediately when queueing/submitting, restore only if immediate run fails
    setValue('');
    setAttachments([]);
    setIsExpanded(false);

    const ok = await onSubmit(effectiveInstruction, toSend);
    if (!ok) {
      setValue(trimmed);
      setAttachments(toSend);
      setIsExpanded(true);
    }
  };

  const handleToggleVoice = () => {
    setLocalNotice(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setLocalNotice('Voice dictation is unavailable in this browser.');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        parts.push(event.results[i][0].transcript);
      }
      setValue(parts.join(' ').trim());
      setIsExpanded(true);
    };
    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNoticeCompat('Could not capture microphone audio.');
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const setVoiceNoticeCompat = (msg: string) => {
    setLocalNotice(msg);
  };

  const processingText = isLoading
    ? queuedCount > 0
      ? `Directing scene (${queuedCount} queued)...`
      : 'Directing 3D scene...'
    : null;
  const statusText =
    localNotice ??
    (isRecording ? `Recording scene (${formatDuration(recordingSeconds)})` : null) ??
    processingText ??
    feedback?.text ??
    null;
  const isError = Boolean(localNotice) || (!isLoading && feedback?.kind === 'error');

  const expandedLayout =
    isExpanded ||
    attachments.length > 0 ||
    value.includes('\n') ||
    value.length > 68;
  const canSubmit = Boolean(value.trim()) || attachments.length > 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex flex-col items-center px-3 sm:bottom-6 sm:px-6">
      {(statusText || recordedVideoUrl) && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-auto mb-2.5 flex max-w-[min(680px,92vw)] items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium shadow-sm transition-opacity duration-200 ${
            isError
              ? 'border border-red-300 bg-red-50 text-red-800'
              : isRecording
                ? 'border border-red-300 bg-red-50 text-red-900'
                : 'border border-slate-300/90 bg-white/95 text-slate-700'
          }`}
        >
          {statusText && <span className="truncate">{statusText}</span>}

          {hasTimeline && !isLoading && !isRecording && (
            <button
              type="button"
              onClick={onReplayTimeline}
              aria-label="Replay directed sequence"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-slate-800"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Replay
            </button>
          )}

          {recordedVideoUrl && !isRecording && (
            <a
              href={recordedVideoUrl}
              download="blockspace-3d-scene.webm"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-slate-900"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              Save WebM
            </a>
          )}

          {!isLoading && !isRecording && (
            <button
              type="button"
              onClick={() => {
                setLocalNotice(null);
                onDismissFeedback();
                onDismissRecording();
              }}
              aria-label="Dismiss message"
              className="ml-0.5 shrink-0 rounded-full px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-slate-800"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        className={`pointer-events-auto flex w-full max-w-[700px] flex-col border border-slate-300/90 bg-white/95 px-2.5 py-2 shadow-[0_12px_36px_rgba(15,23,42,0.14)] transition-[border-radius,box-shadow] duration-200 focus-within:border-slate-500 focus-within:shadow-[0_16px_42px_rgba(15,23,42,0.18)] ${
          expandedLayout ? 'rounded-[24px]' : 'rounded-full'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
          multiple
          onChange={handleFileChange}
          aria-label="Upload reference image files"
          className="hidden"
        />

        {attachments.length > 0 && (
          <div
            data-testid="attachment-preview-strip"
            className="mb-1.5 flex flex-wrap items-center gap-2 border-b border-slate-200/80 px-2 pb-2 pt-0.5"
          >
            {attachments.map((img, idx) => (
              <div
                key={img.id}
                className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
              >
                <img
                  src={img.dataUrl}
                  alt={img.name || `Reference image ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-slate-900/75 px-1 text-[10px] font-semibold leading-tight text-white">
                  {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(img.id)}
                  aria-label={`Remove image ${idx + 1}`}
                  className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-white transition-colors hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <X className="h-2.5 w-2.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex w-full items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onFocus={() => setIsExpanded(true)}
            onBlur={() => {
              if (!value.trim() && attachments.length === 0) {
                setIsExpanded(false);
              }
            }}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleFormSubmit();
              }
            }}
            aria-label="Scene instruction"
            placeholder="Describe a 3D scene change..."
            className="max-h-32 min-h-[42px] flex-1 resize-none bg-transparent py-2.5 pl-3.5 pr-1 text-[15px] leading-snug text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />

          <div className="flex shrink-0 items-center gap-1 pb-0.5">
            <button
              type="button"
              onClick={handleOpenFilePicker}
              aria-label="Attach reference images"
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              <ImagePlus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleRecording}
              aria-label={isRecording ? 'Stop recording' : 'Record 3D scene video'}
              aria-pressed={isRecording}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                isRecording
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {isRecording ? (
                <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              ) : (
                <Video className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleVoice}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              aria-pressed={isListening}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                isListening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {isListening ? (
                <MicOff className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Mic className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              aria-label="Send command"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              {isLoading ? (
                <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
              ) : (
                <ArrowUp className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
