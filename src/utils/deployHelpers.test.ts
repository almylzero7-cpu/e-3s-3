import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApiUrl } from './api';
import { buildAssetUrl } from './assetUrl';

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
