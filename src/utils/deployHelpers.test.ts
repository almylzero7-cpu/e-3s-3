import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApiUrl, isStaticOnlyHost, isWorkerBaseUrl } from './api';
import { buildAssetUrl } from './assetUrl';
import {
  extractGeminiText,
  isOriginAllowed,
  parseAllowedOrigins,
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
});
