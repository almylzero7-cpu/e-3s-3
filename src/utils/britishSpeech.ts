export type SpeechRate = 0.8 | 1.0;

export interface VoiceCandidate {
  name: string;
  lang: string;
  localService?: boolean;
  default?: boolean;
}

export interface BritishSpeechState {
  speakingId: string | null;
  rate: SpeechRate;
  voiceLabel: string;
  supported: boolean;
}

const RATE_STORAGE_KEY = 'third-sec-en-speech-rate';

/**
 * Checks whether a string contains at least one readable English word.
 */
export function hasEnglishText(text: string): boolean {
  return /[A-Za-z]{2,}/.test(text);
}

/**
 * Normalizes a BCP-47 language tag (e.g. `en_GB` -> `en-gb`).
 */
export function normalizeLangTag(lang: string): string {
  return (lang || '').trim().replace(/_/g, '-').toLowerCase();
}

/**
 * Scores candidate browser voices strictly for British English (`en-GB`).
 * Returns -1 for any non-British voice so the selector never falls back to an American voice name.
 */
export function scoreBritishVoice(voice: VoiceCandidate): number {
  const lang = normalizeLangTag(voice.lang);
  const name = (voice.name || '').toLowerCase();

  const isGbLang = lang === 'en-gb' || lang.startsWith('en-gb-');
  const isGbNamed =
    lang.startsWith('en') &&
    (name.includes('uk english') ||
      name.includes('british') ||
      name.includes('en-gb') ||
      name.includes('great britain'));

  if (!isGbLang && !isGbNamed) return -1;

  let score = isGbLang ? 50 : 35;

  // Quality modifiers
  if (name.includes('natural')) score += 45;
  if (name.includes('neural')) score += 40;
  if (name.includes('online')) score += 25;
  if (name.includes('enhanced') || name.includes('premium')) score += 20;

  // Preferred clear British English voices across Windows, Chrome, macOS, and iOS
  if (name.includes('libby')) score += 35;
  else if (name.includes('sonia')) score += 34;
  else if (name.includes('ryan')) score += 33;
  else if (name.includes('google uk english female')) score += 38;
  else if (name.includes('google uk english male')) score += 35;
  else if (name.includes('serena')) score += 32;
  else if (name.includes('kate')) score += 31;
  else if (name.includes('arthur')) score += 30;
  else if (name.includes('daniel')) score += 29;
  else if (name.includes('oliver')) score += 28;
  else if (name.includes('thomas') || name.includes('maisie') || name.includes('martha')) score += 26;

  return score;
}

/**
 * Selects the clearest available British English (`en-GB`) voice from the browser's list.
 */
export function pickBritishVoice<T extends VoiceCandidate>(voices: T[]): T | null {
  let best: T | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    const score = scoreBritishVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return best;
}

/**
 * Strips markdown, converts fill-in-the-blank underscores/ellipses into natural pauses,
 * and cleans spacing so the British voice sounds accurate and clear.
 */
export function cleanTextForBritishSpeech(raw: string): string {
  if (!raw) return '';

  let text = raw
    // Normalize line breaks into pauses
    .replace(/\r\n?/g, '\n')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '. ')
    // Strip markdown code fences/backticks/headings/bold/italic markers
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    // Replace blanks (e.g. ____, ___, __) with spoken pause
    .replace(/_{2,}/g, ', blank, ')
    // Replace ellipsis blanks (e.g. ... or …) with a gentle blank pause
    .replace(/\.\.\.|…/g, ', blank, ')
    // Replace standalone number-in-parens blank markers like (1) in cloze text
    .replace(/\(\s*\d+\s*\)/g, ', blank, ')
    // Friendly spoken forms for common abbreviations found in exams/textbooks
    .replace(/\be\.g\.\s*/gi, 'for example, ')
    .replace(/\bi\.e\.\s*/gi, 'that is, ')
    .replace(/\bP\.P\.\b/gi, 'past participle')
    .replace(/\bWB\b/g, 'Workbook')
    .replace(/\bSB\b/g, 'Student Book')
    .replace(/\bT\/F\b/gi, 'True or False')
    // Convert slash alternatives cleanly (e.g. pain/sore -> pain, or sore)
    .replace(/\s*\/\s*/g, ', or ')
    // Clean excess quotes/brackets that sound awkward
    .replace(/[“”"]/g, '')
    .replace(/[•·]/g, ', ')
    // Remove leftover Arabic characters if any leaked into an English prompt
    .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+/g, ' ')
    // Normalize stray empty parentheses left after removing Arabic hints
    .replace(/\(\s*\)/g, ' ')
    // Clean repeated punctuation and spaces
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*\./g, '.')
    .replace(/\.\s*\./g, '.')
    .replace(/\s+([,.;:?!])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Strip leading bullet or dangling punctuation
  text = text.replace(/^[,;:\s]+/, '').replace(/[,;:\s]+$/, '').trim();
  return text;
}

/**
 * Extracts only readable English segments from mixed Arabic/English AI replies
 * so British TTS pronounces the English words and example sentences cleanly.
 */
export function extractEnglishForSpeech(raw: string): string {
  if (!raw) return '';

  const withoutMd = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[`*_#]/g, ' ')
    .replace(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]+/g, ' | ');

  const segments = withoutMd
    .split('|')
    .map((seg) => seg.replace(/^[.,;:!?\-\s()]+|[.,;:!?\-\s()]+$/g, '').trim())
    .filter((seg) => /[A-Za-z]{2,}/.test(seg));

  return cleanTextForBritishSpeech(segments.join('. '));
}

/**
 * Formats verb table rows for natural British pronunciation: "go, went, gone".
 */
export function formatVerbForSpeech(base: string, past: string, pp: string): string {
  const parts = [base, past, pp]
    .map((part) => cleanTextForBritishSpeech(part))
    .filter(Boolean);
  return parts.join('. ');
}

/**
 * Splits long passages into sentence-safe chunks so browsers never cut off playback
 * around the 15-second Web Speech limit.
 */
export function splitTextIntoChunks(text: string, maxChunkLen = 180): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkLen) return [cleaned];

  const sentences = cleaned.match(/[^.!?]+[.!?]*\s*/g) ?? [cleaned];
  const chunks: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (current && `${current} ${sentence}`.length > maxChunkLen) {
      chunks.push(current);
      current = '';
    }

    if (sentence.length <= maxChunkLen) {
      current = current ? `${current} ${sentence}` : sentence;
    } else {
      // Fall back to clause/word splitting for very long single sentences
      const clauses = sentence.split(/([,;:])/).reduce<string[]>((acc, piece) => {
        if (!piece) return acc;
        if (/^[,;:]$/.test(piece) && acc.length > 0) {
          acc[acc.length - 1] += piece;
        } else {
          acc.push(piece.trim());
        }
        return acc;
      }, []);

      for (const clause of clauses) {
        if (!clause) continue;
        if (current && `${current} ${clause}`.length > maxChunkLen) {
          chunks.push(current);
          current = '';
        }
        if (clause.length <= maxChunkLen) {
          current = current ? `${current} ${clause}` : clause;
        } else {
          const words = clause.split(/\s+/);
          for (const word of words) {
            if (current && `${current} ${word}`.length > maxChunkLen) {
              chunks.push(current);
              current = word;
            } else {
              current = current ? `${current} ${word}` : word;
            }
          }
        }
      }
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

// ---------------------------------------------------------------------------
// Browser Singleton Controller (Web Speech API, zero API cost, zero latency)
// ---------------------------------------------------------------------------

type Listener = (state: BritishSpeechState) => void;

const listeners = new Set<Listener>();

function isBrowserSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function loadSavedRate(): SpeechRate {
  if (typeof window === 'undefined') return 1.0;
  try {
    const val = window.localStorage.getItem(RATE_STORAGE_KEY);
    return val === '0.8' ? 0.8 : 1.0;
  } catch {
    return 1.0;
  }
}

let activeToken = 0;
let initializedVoices = false;
let currentState: BritishSpeechState = {
  speakingId: null,
  rate: loadSavedRate(),
  voiceLabel: 'UK · en-GB',
  supported: isBrowserSpeechSupported(),
};

function notify() {
  for (const listener of listeners) {
    listener(currentState);
  }
}

function updateVoiceLabel() {
  if (!isBrowserSpeechSupported()) return;
  const voices = window.speechSynthesis.getVoices();
  const chosen = pickBritishVoice(voices);
  const nextLabel = chosen ? chosen.name.replace(/Microsoft |Google |Online \(Natural\) - /g, '').trim() : 'UK · en-GB';
  if (nextLabel !== currentState.voiceLabel) {
    currentState = { ...currentState, voiceLabel: nextLabel };
    notify();
  }
}

function ensureVoicesReady() {
  if (initializedVoices || !isBrowserSpeechSupported()) return;
  initializedVoices = true;
  updateVoiceLabel();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', updateVoiceLabel);
  } else {
    window.speechSynthesis.onvoiceschanged = updateVoiceLabel;
  }
  window.addEventListener('beforeunload', () => {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  });
}

export function getBritishSpeechState(): BritishSpeechState {
  return currentState;
}

export function subscribeBritishSpeech(listener: Listener): () => void {
  ensureVoicesReady();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setGlobalSpeechRate(rate: SpeechRate): void {
  currentState = { ...currentState, rate };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RATE_STORAGE_KEY, String(rate));
    } catch {
      // ignore storage restrictions
    }
  }
  notify();
}

export function stopBritishSpeech(): void {
  activeToken += 1;
  if (isBrowserSpeechSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (currentState.speakingId !== null) {
    currentState = { ...currentState, speakingId: null };
    notify();
  }
}

export interface SpeakOptions {
  rate?: SpeechRate;
  extractEnglish?: boolean;
}

export function speakBritish(id: string, rawText: string, options?: SpeakOptions): void {
  if (!isBrowserSpeechSupported()) return;
  ensureVoicesReady();

  // Clicking the currently speaking button toggles it off
  if (currentState.speakingId === id) {
    stopBritishSpeech();
    return;
  }

  const prepared = options?.extractEnglish
    ? extractEnglishForSpeech(rawText)
    : cleanTextForBritishSpeech(rawText);

  if (!prepared) return;

  const chunks = splitTextIntoChunks(prepared, 180);
  if (chunks.length === 0) return;

  stopBritishSpeech();
  const token = ++activeToken;
  const synth = window.speechSynthesis;
  const chosenVoice = pickBritishVoice(synth.getVoices());
  const rate = options?.rate ?? currentState.rate;

  currentState = {
    ...currentState,
    speakingId: id,
    voiceLabel: chosenVoice
      ? chosenVoice.name.replace(/Microsoft |Google |Online \(Natural\) - /g, '').trim()
      : 'UK · en-GB',
  };
  notify();

  let chunkIndex = 0;

  const speakNext = () => {
    if (token !== activeToken) return;
    if (chunkIndex >= chunks.length) {
      currentState = { ...currentState, speakingId: null };
      notify();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[chunkIndex]);
    utterance.lang = 'en-GB';
    if (chosenVoice) {
      utterance.voice = chosenVoice;
    }
    utterance.rate = rate;
    utterance.pitch = 1.0;

    utterance.onend = () => {
      if (token !== activeToken) return;
      chunkIndex += 1;
      speakNext();
    };

    utterance.onerror = () => {
      if (token !== activeToken) return;
      // Avoid getting stuck in playing state on transient synthesis cancellation
      currentState = { ...currentState, speakingId: null };
      notify();
    };

    try {
      synth.speak(utterance);
    } catch {
      if (token === activeToken) {
        currentState = { ...currentState, speakingId: null };
        notify();
      }
    }
  };

  speakNext();
}
