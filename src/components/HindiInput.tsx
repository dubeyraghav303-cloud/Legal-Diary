import React, { useEffect, useId, useRef, useState } from 'react';
import { Mic, MicOff, WifiOff, BookOpen } from 'lucide-react';
import { bumpDictionaryUsage, searchDictionary } from '../db/database';
import type { LegalDictionaryEntry } from '../types/legal';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

interface SuggestionItem {
  label: string;
  sublabel?: string;
  source: 'dictionary' | 'google';
  dictId?: number;
}

export interface HindiInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  className?: string;
  id?: string;
  disabled?: boolean;
  compact?: boolean;
}

function extractLastLatinWord(text: string, cursorPos: number): {
  word: string;
  start: number;
  end: number;
} | null {
  const before = text.slice(0, cursorPos);
  const match = before.match(/([A-Za-z][A-Za-z0-9'-]*)$/);
  if (!match) return null;
  const word = match[1];
  return {
    word,
    start: cursorPos - word.length,
    end: cursorPos,
  };
}

async function fetchGoogleTransliteration(
  word: string,
  signal: AbortSignal
): Promise<string[]> {
  const url = `https://inputtools.google.com/request?text=${encodeURIComponent(
    word
  )}&itc=hi-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('HTTP error');
  const data = (await res.json()) as [string, [string, string[]][]];
  if (data[0] !== 'SUCCESS' || !Array.isArray(data[1]) || !data[1][0]) {
    return [];
  }
  return data[1][0][1] ?? [];
}

export const HindiInput: React.FC<HindiInputProps> = ({
  value,
  onChange,
  placeholder,
  multiline = false,
  rows = 2,
  className = '',
  id,
  disabled = false,
  compact = false,
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showOfflinePill, setShowOfflinePill] = useState(!navigator.onLine);
  const [isListening, setIsListening] = useState(false);

  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const dictTimerRef = useRef<number | null>(null);
  const activeWordRef = useRef<{ start: number; end: number } | null>(null);

  const SpeechCtor =
    typeof window !== 'undefined'
      ? (window as WindowWithSpeech).SpeechRecognition ||
        (window as WindowWithSpeech).webkitSpeechRecognition
      : undefined;

  useEffect(() => {
    const handleOnline = () => setShowOfflinePill(false);
    const handleOffline = () => setShowOfflinePill(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (dictTimerRef.current) window.clearTimeout(dictTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const queryLocalDictionary = (nextVal: string, cursorPos: number) => {
    if (dictTimerRef.current) window.clearTimeout(dictTimerRef.current);
    const token = extractLastLatinWord(nextVal, cursorPos);
    if (!token || token.word.length < 2) {
      setSuggestions([]);
      activeWordRef.current = null;
      return;
    }

    activeWordRef.current = { start: token.start, end: token.end };

    dictTimerRef.current = window.setTimeout(async () => {
      try {
        const matches: LegalDictionaryEntry[] = await searchDictionary(token.word);
        if (matches.length > 0) {
          setSuggestions(
            matches.map((m) => ({
              label: m.hindi_value,
              sublabel: m.hinglish_key,
              source: 'dictionary',
              dictId: m.id,
            }))
          );
          setActiveIndex(0);
        } else {
          setSuggestions([]);
        }
      } catch {
        setSuggestions([]);
      }
    }, 100);
  };

  const applySuggestion = (item: SuggestionItem, appendSpace = true) => {
    const el = inputRef.current;
    const range = activeWordRef.current;
    if (!range) return;

    const suffix = appendSpace ? ' ' : '';
    const nextValue =
      value.slice(0, range.start) + item.label + suffix + value.slice(range.end);
    onChange(nextValue);
    setSuggestions([]);
    activeWordRef.current = null;

    if (item.source === 'dictionary' && item.dictId) {
      bumpDictionaryUsage(item.dictId).catch(() => {});
    }

    const nextCursor = range.start + item.label.length + suffix.length;
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleSpaceTransliteration = async (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const el = e.currentTarget;
    const cursorPos = el.selectionStart ?? value.length;
    const token = extractLastLatinWord(value, cursorPos);
    if (!token || token.word.length < 2) return;

    // If dictionary already matched an exact hinglish_key, auto-select it on Space
    const exactDict = suggestions.find(
      (s) =>
        s.source === 'dictionary' &&
        s.sublabel?.toLowerCase() === token.word.toLowerCase()
    );
    if (exactDict) {
      e.preventDefault();
      activeWordRef.current = { start: token.start, end: token.end };
      applySuggestion(exactDict, true);
      return;
    }

    if (!navigator.onLine) {
      setShowOfflinePill(true);
      return;
    }

    e.preventDefault();
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 800);

    try {
      const candidates = await fetchGoogleTransliteration(token.word, controller.signal);
      window.clearTimeout(timeoutId);
      setShowOfflinePill(false);

      if (candidates.length > 0) {
        const top = candidates[0];
        const nextVal =
          value.slice(0, token.start) + top + ' ' + value.slice(token.end);
        onChange(nextVal);

        // Keep remaining candidates available briefly if user wants to switch
        if (candidates.length > 1) {
          activeWordRef.current = {
            start: token.start,
            end: token.start + top.length + 1,
          };
          setSuggestions(
            candidates.map((c) => ({
              label: c,
              sublabel: token.word,
              source: 'google',
            }))
          );
          setActiveIndex(0);
        } else {
          setSuggestions([]);
        }

        const nextCursor = token.start + top.length + 1;
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(nextCursor, nextCursor);
        });
      } else {
        // Insert plain space if no candidates returned
        const nextVal = value.slice(0, cursorPos) + ' ' + value.slice(cursorPos);
        onChange(nextVal);
      }
    } catch {
      window.clearTimeout(timeoutId);
      setShowOfflinePill(true);
      const nextVal = value.slice(0, cursorPos) + ' ' + value.slice(cursorPos);
      onChange(nextVal);
      const nextCursor = cursorPos + 1;
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      });
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        applySuggestion(suggestions[activeIndex], true);
        return;
      }
      if (e.key === 'Escape') {
        setSuggestions([]);
        return;
      }
    }

    if (e.key === ' ') {
      void handleSpaceTransliteration(e);
    }
  };

  const toggleVoiceDictation = () => {
    if (!SpeechCtor) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = 'hi-IN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      if (transcript.trim()) {
        const sep = value.trim().length > 0 ? ' ' : '';
        onChange(`${value}${sep}${transcript.trim()}`);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const sharedInputClasses = `w-full font-hindi rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-700/15 disabled:bg-slate-50 disabled:text-slate-400 ${
    compact ? 'px-2.5 py-1.5 text-sm' : 'px-3 py-2 text-sm'
  } ${SpeechCtor ? 'pr-9' : ''} ${className}`;

  return (
    <div className="relative w-full">
      <div className="relative flex items-start">
        {multiline ? (
          <textarea
            ref={(node) => {
              inputRef.current = node;
            }}
            id={inputId}
            rows={rows}
            value={value}
            disabled={disabled}
            placeholder={placeholder}
            onChange={(e) => {
              const nextVal = e.target.value;
              onChange(nextVal);
              queryLocalDictionary(nextVal, e.target.selectionStart ?? nextVal.length);
            }}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              window.setTimeout(() => setSuggestions([]), 160);
            }}
            className={sharedInputClasses}
          />
        ) : (
          <input
            ref={(node) => {
              inputRef.current = node;
            }}
            id={inputId}
            type="text"
            value={value}
            disabled={disabled}
            placeholder={placeholder}
            onChange={(e) => {
              const nextVal = e.target.value;
              onChange(nextVal);
              queryLocalDictionary(nextVal, e.target.selectionStart ?? nextVal.length);
            }}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              window.setTimeout(() => setSuggestions([]), 160);
            }}
            className={sharedInputClasses}
          />
        )}

        {SpeechCtor && !disabled && (
          <button
            type="button"
            onClick={toggleVoiceDictation}
            title={isListening ? 'Stop Hindi Dictation' : 'Hindi Voice Dictation (hi-IN)'}
            aria-label={isListening ? 'Stop Hindi Dictation' : 'Start Hindi Voice Dictation'}
            className={`absolute right-2 ${
              multiline ? 'top-2' : 'top-1/2 -translate-y-1/2'
            } rounded p-1 transition-colors ${
              isListening
                ? 'bg-red-50 text-red-600 ring-1 ring-red-200'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Floating suggestion picker (Offline Dictionary + Google Phonetic Transliteration) */}
      {suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 z-30 mt-1 max-h-52 w-full min-w-[220px] overflow-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          {suggestions.map((item, idx) => (
            <li
              key={`${item.source}-${item.label}-${idx}`}
              role="option"
              aria-selected={idx === activeIndex}
              onMouseDown={(e) => {
                e.preventDefault();
                applySuggestion(item, true);
              }}
              className={`flex cursor-pointer items-center justify-between px-3 py-1.5 text-sm ${
                idx === activeIndex
                  ? 'bg-amber-50 text-slate-950'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="font-hindi font-medium">{item.label}</span>
              <span className="flex items-center gap-1 text-xs text-slate-400">
                {item.source === 'dictionary' && <BookOpen className="h-3 w-3 text-amber-700" />}
                {item.sublabel}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Non-intrusive offline fallback status pill */}
      {showOfflinePill && !compact && (
        <div className="mt-1 inline-flex items-center gap-1.5 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          <WifiOff className="h-3 w-3 text-amber-700" />
          <span>Offline — Use Win + Space (Hindi Phonetic)</span>
        </div>
      )}
    </div>
  );
};
