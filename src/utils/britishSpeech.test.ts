import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanTextForBritishSpeech,
  extractEnglishForSpeech,
  formatVerbForSpeech,
  hasEnglishText,
  pickBritishVoice,
  scoreBritishVoice,
  splitTextIntoChunks,
} from './britishSpeech';

test('pickBritishVoice prefers natural British English voices over generic or US voices', () => {
  const voices = [
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Samantha', lang: 'en-US' },
    { name: 'Generic UK', lang: 'en-GB' },
    { name: 'Daniel', lang: 'en-GB' },
    { name: 'Microsoft Libby Online (Natural) - English (United Kingdom)', lang: 'en-GB' },
    { name: 'Arabic Saudi', lang: 'ar-SA' },
  ];

  const chosen = pickBritishVoice(voices);
  assert.ok(chosen);
  assert.match(chosen.name, /Libby/i);
  assert.equal(scoreBritishVoice(voices[0]), -1);
  assert.equal(scoreBritishVoice(voices[5]), -1);
});

test('pickBritishVoice returns null when no British voice exists instead of selecting US voice', () => {
  const voices = [
    { name: 'Google US English', lang: 'en-US' },
    { name: 'Alex', lang: 'en-US' },
    { name: 'Arabic', lang: 'ar-EG' },
  ];
  assert.equal(pickBritishVoice(voices), null);
});

test('pickBritishVoice normalizes en_GB language tags', () => {
  const chosen = pickBritishVoice([{ name: 'Kate', lang: 'en_GB' }]);
  assert.ok(chosen);
  assert.equal(chosen.name, 'Kate');
});

test('cleanTextForBritishSpeech turns blanks and markdown into natural pauses', () => {
  const cleaned = cleanTextForBritishSpeech(
    'She **hurt** her back while `lifting` ____ heavy boxes...'
  );
  assert.equal(cleaned, 'She hurt her back while lifting, blank, heavy boxes, blank');
});

test('cleanTextForBritishSpeech expands textbook abbreviations and slashes cleanly', () => {
  const cleaned = cleanTextForBritishSpeech('Use pain/sore, e.g. my back hurts (WB 7.B)');
  assert.equal(cleaned, 'Use pain, or sore, for example, my back hurts (Workbook 7.B)');
});

test('extractEnglishForSpeech pulls English phrases out of mixed Arabic/English tutor replies', () => {
  const mixed = 'كلمة **pain** هي اسم تعني ألم، مثال: `I have a pain in my knee.` وكلمة **hurt** فعل.';
  const extracted = extractEnglishForSpeech(mixed);
  assert.equal(extracted, 'pain. I have a pain in my knee. hurt');
  assert.equal(hasEnglishText(mixed), true);
  assert.equal(hasEnglishText('مرحباً بك في المنصة'), false);
});

test('formatVerbForSpeech separates base, past, and past participle clearly', () => {
  assert.equal(formatVerbForSpeech('burn', 'burnt / burned', 'burnt / burned'), 'burn. burnt, or burned. burnt, or burned');
  assert.equal(formatVerbForSpeech('go', 'went', 'gone'), 'go. went. gone');
});

test('splitTextIntoChunks breaks long passages at sentence boundaries under max length', () => {
  const passage =
    'Smoking is a dangerous habit that causes serious health problems around the world. ' +
    'Every year, thousands of people develop lung cancer and heart disease because of nicotine. ' +
    'Most smokers start when they are very young teenagers, often influenced by friends and media. ' +
    'Stopping smoking improves breathing, saves money, and protects your family from harmful smoke.';

  const chunks = splitTextIntoChunks(passage, 170);
  assert.ok(chunks.length >= 3);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 170, `Chunk too long: ${chunk.length}`);
  }
  assert.equal(chunks.join(' '), passage);
});
