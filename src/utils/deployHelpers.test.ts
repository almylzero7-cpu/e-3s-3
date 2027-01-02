import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApiUrl, isStaticOnlyHost, isWorkerBaseUrl } from './api';
import { buildAssetUrl } from './assetUrl';
import {
  checkBurstLimit,
  classifyUpstreamFailures,
  extractGeminiText,
  isOriginAllowed,
  normalizeQuestionForCache,
  parseAllowedOrigins,
  parseSecretList,
  readSecret,
  resetBurstBucketsForTest,
  stripThinkTags,
} from '../../cloudflare-worker/worker.js';

test('buildApiUrl handles empty base, trailing slashes, and relative paths', () => {
  assert.equal(buildApiUrl('', '/api/progress'), '/api/progress');
  assert.equal(
    buildApiUrl('https://api.example.com/', '/api/progress'),
    'https://api.example.com/api/progress'
  );
  assert.equal(
    buildApiUrl('https://api.example.com///', 'api/tutor'),
    'https://api.example.com/api/tutor'
  );
});

test('isWorkerBaseUrl and isStaticOnlyHost detect Cloudflare Workers and GitHub Pages accurately', () => {
  assert.equal(isWorkerBaseUrl('https://sanah-thalitha-tutor.example.workers.dev'), true);
  assert.equal(isWorkerBaseUrl('https://sanah-thalitha-tutor.example.workers.dev/'), true);
  assert.equal(isWorkerBaseUrl('https://api.example.com'), false);
  assert.equal(isWorkerBaseUrl(''), false);

  assert.equal(isStaticOnlyHost('almylzero7-cpu.github.io', ''), true);
  assert.equal(
    isStaticOnlyHost('almylzero7-cpu.github.io', 'https://sanah-thalitha-tutor.example.workers.dev'),
    false
  );
  assert.equal(isStaticOnlyHost('localhost', ''), false);
});

test('buildAssetUrl resolves public assets for root and GitHub Pages subpaths', () => {
  assert.equal(
    buildAssetUrl('/', '/assets/aistudio/sample.jpg'),
    '/assets/aistudio/sample.jpg'
  );
  assert.equal(
    buildAssetUrl('/itqan-english/', '/assets/aistudio/sample.jpg'),
    '/itqan-english/assets/aistudio/sample.jpg'
  );
  assert.equal(
    buildAssetUrl('/itqan-english', 'assets/aistudio/sample.jpg'),
    '/itqan-english/assets/aistudio/sample.jpg'
  );
  assert.equal(
    buildAssetUrl('/itqan-english/', 'https://example.com/x.jpg'),
    'https://example.com/x.jpg'
  );
});

test('cloudflare worker CORS and response parser helpers work cleanly', () => {
  const allowed = parseAllowedOrigins(
    '"\u200Fhttps://ALMYLZERO7-CPU.github.io/e-3s-3/\u200E", http://localhost:3000'
  );
  assert.equal(isOriginAllowed('https://almylzero7-cpu.github.io', allowed), true);
  assert.equal(isOriginAllowed('http://localhost:3000', allowed), true);
  assert.equal(isOriginAllowed('https://evil.example.com', allowed), false);

  assert.equal(
    stripThinkTags('<think>internal reasoning</think>\nPain is a noun.'),
    'Pain is a noun.'
  );

  // Actual Gemini Interactions REST response shape (steps[])
  const fromSteps = extractGeminiText({
    status: 'completed',
    steps: [
      { type: 'thought', signature: 'abc' },
      { type: 'model_output', content: [{ type: 'text', text: 'Ok' }] },
    ],
  });
  assert.equal(fromSteps, 'Ok');

  // Fallback outputs[] and output_text shapes
  assert.equal(extractGeminiText({ output_text: 'Hello' }), 'Hello');
  assert.equal(extractGeminiText({ outputs: [{ type: 'text', text: 'Hi' }] }), 'Hi');
  assert.equal(extractGeminiText({}), '');

  // Secret normalization (strips invisible bidi marks, spaces, and quotes)
  assert.equal(readSecret({ GROQ_API_KEY: '  "\u200Fgsk_test123\u200E"  ' }, 'GROQ_API_KEY'), 'gsk_test123');
  assert.equal(readSecret({ GROQ_API_KEY: '   ' }, 'GROQ_API_KEY'), '');
  assert.equal(readSecret(undefined, 'GROQ_API_KEY'), '');

  // Upstream error classification
  assert.equal(
    classifyUpstreamFailures([{ provider: 'groq/openai/gpt-oss-120b', status: 401, reason: 'HTTP_401' }]),
    'INVALID_API_KEY'
  );
  assert.equal(
    classifyUpstreamFailures([
      { provider: 'groq/openai/gpt-oss-120b', status: 429, reason: 'HTTP_429' },
      { provider: 'groq/openai/gpt-oss-20b', status: 429, reason: 'HTTP_429' },
    ]),
    'RESOURCE_EXHAUSTED'
  );
  assert.equal(
    classifyUpstreamFailures([{ provider: 'groq/openai/gpt-oss-120b', status: undefined, reason: 'TIMEOUT' }]),
    'UPSTREAM_TIMEOUT'
  );
});

test('cloudflare worker multi-key rotation, cache normalization, and burst limiting work cleanly', () => {
  const keys = parseSecretList(
    { GROQ_API_KEY: 'gsk_primary', GROQ_API_KEYS: 'gsk_primary, gsk_backup1; "gsk_backup2"' },
    'GROQ_API_KEY',
    'GROQ_API_KEYS'
  );
  assert.deepEqual(keys, ['gsk_primary', 'gsk_backup1', 'gsk_backup2']);

  // Arabic normalization ensures equivalent questions hit the same Edge Cache entry
  const k1 = normalizeQuestionForCache('ما الفرق بين pain و sore؟', 'الوحدة الأولى', 'explain');
  const k2 = normalizeQuestionForCache('مَا الفَرْقُ بين pain و sore?', 'الوحده الاولي', 'explain');
  assert.equal(k1, k2);

  // Per-IP burst guard enforces cap and resets after window passes
  resetBurstBucketsForTest();
  assert.equal(checkBurstLimit('1.2.3.4', 1000, 2, 60_000).allowed, true);
  assert.equal(checkBurstLimit('1.2.3.4', 2000, 2, 60_000).allowed, true);
  const blocked = checkBurstLimit('1.2.3.4', 3000, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 57);
  // After 60s window expires, allowed again
  assert.equal(checkBurstLimit('1.2.3.4', 62_000, 2, 60_000).allowed, true);
  resetBurstBucketsForTest();
});
