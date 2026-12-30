import test from 'node:test';
import assert from 'node:assert/strict';
import { answerFromCurriculum, normalizeQuery } from './localTutor';

test('normalizeQuery strips Arabic diacritics and normalizes letter forms', () => {
  assert.equal(normalizeQuery('القَاعِدَةُ الأُولَى!'), 'القاعده الاولي');
  assert.equal(normalizeQuery('  Used   To?  '), 'used to');
});

test('looks up verb conjugations in Arabic and English', () => {
  const arReply = answerFromCurriculum({
    message: 'ما تصريف الفعل break؟',
    contextKey: 'general',
  });
  assert.match(arReply, /break\s*→\s*broke\s*→\s*broken/);
  assert.match(arReply, /يكسر/);

  const enReply = answerFromCurriculum({
    message: 'write',
    contextKey: 'general',
  });
  assert.match(enReply, /write\s*→\s*wrote\s*→\s*written/);
});

test('explains core grammar rules including used to, while/when, and pain/sore/hurt', () => {
  const usedTo = answerFromCurriculum({
    message: 'اشرح لي قاعدة used to',
    contextKey: 'general',
  });
  assert.match(usedTo, /didn't use to/i);

  const whileWhen = answerFromCurriculum({
    message: 'الفرق بين while و when',
    contextKey: 'general',
  });
  assert.match(whileWhen, /Past Continuous/i);

  const painRule = answerFromCurriculum({
    message: 'ما الفرق بين pain و sore و hurt؟',
    contextKey: 'general',
  });
  assert.match(painRule, /My eyes are sore/i);
  assert.match(painRule, /My back hurts/i);
});

test('looks up certificate exam questions by number', () => {
  const q6 = answerFromCurriculum({
    message: 'سؤال 6 من أسئلة الشهادة',
    contextKey: 'general',
  });
  assert.match(q6, /114,000/);
  assert.match(q6, /False/);
});

test('supports hint, simpler, and practice quick actions', () => {
  const hint = answerFromCurriculum({
    message: 'أعطني تلميحاً',
    contextKey: 'grammar-phrasal-verbs',
    mode: 'hint',
  });
  assert.match(hint, /تلميح/);

  const practice = answerFromCurriculum({
    message: 'أسئلة تدريبية',
    contextKey: 'lesson-1',
    mode: 'practice',
  });
  assert.match(practice, /1\)/);
  assert.match(practice, /2\)/);
  assert.match(practice, /الإجابات للمراجعة/);
});

test('responds honestly when question is outside Unit 1 curriculum', () => {
  const reply = answerFromCurriculum({
    message: 'كم سعر الدولار في طوكيو اليوم؟',
    contextKey: 'general',
  });
  assert.match(reply, /لم أجد إجابة مطابقة تماماً/);
});
