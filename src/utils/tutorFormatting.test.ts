import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findPreviousUserPrompt,
  parseInlineSegments,
  parseMessageBlocks,
} from './tutorFormatting';

test('parseInlineSegments splits bold, italic, and code tokens without HTML injection', () => {
  const segs = parseInlineSegments('الفرق بين `pain` و **sore** و *hurt* واضح.');
  assert.deepEqual(segs, [
    { kind: 'text', value: 'الفرق بين ' },
    { kind: 'code', value: 'pain' },
    { kind: 'text', value: ' و ' },
    { kind: 'strong', value: 'sore' },
    { kind: 'text', value: ' و ' },
    { kind: 'em', value: 'hurt' },
    { kind: 'text', value: ' واضح.' },
  ]);
});

test('parseMessageBlocks groups headings, bullet lists, numbered lists, and paragraphs cleanly', () => {
  const sample = [
    '### الفرق السريع',
    '',
    '1. كلمة pain اسم.',
    '2. كلمة sore صفة.',
    '',
    '- مثال: I have a pain.',
    '- مثال: My throat is sore.',
  ].join('\n');

  const blocks = parseMessageBlocks(sample);
  assert.equal(blocks[0]?.kind, 'paragraph');
  assert.equal(blocks[1]?.kind, 'spacer');
  assert.equal(blocks[2]?.kind, 'ol');
  assert.equal(blocks[3]?.kind, 'spacer');
  assert.equal(blocks[4]?.kind, 'ul');
  if (blocks[2]?.kind === 'ol') {
    assert.equal(blocks[2].items.length, 2);
    assert.equal(blocks[2].items[0]?.num, '1');
  }
  if (blocks[4]?.kind === 'ul') {
    assert.equal(blocks[4].items.length, 2);
  }
});

test('findPreviousUserPrompt returns nearest preceding user message', () => {
  const msgs = [
    { role: 'user', content: 'سؤال أول' },
    { role: 'assistant', content: 'رد أول' },
    { role: 'user', content: 'سؤال ثاني' },
    { role: 'assistant', content: 'رد ثاني' },
  ];
  assert.equal(findPreviousUserPrompt(msgs, 3), 'سؤال ثاني');
  assert.equal(findPreviousUserPrompt(msgs, 1), 'سؤال أول');
  assert.equal(findPreviousUserPrompt(msgs, 0), null);
});
