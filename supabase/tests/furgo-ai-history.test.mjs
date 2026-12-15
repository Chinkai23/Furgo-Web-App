import test from 'node:test';
import assert from 'node:assert/strict';
import { selectWithinBudget } from '../functions/_shared/furgo-ai-history.ts';

test('preserves essential input and whole records under a supplied counter', async () => {
  const count = s => s.length; // Synthetic counter, not a provider tokenizer.
  const result = await selectWithinBudget('Instructions', 'Current request',
    [{role:'user',content:'x'.repeat(2000)}, {role:'assistant',content:'Recent'}],
    [{label:'health',value:{note:'y'.repeat(2000)}}], count);
  assert.equal(result.input.current, 'Current request');
  assert.deepEqual(result.input.history, [{role:'assistant',content:'Recent'}]);
  assert.deepEqual(result.input.context, []);
  assert.ok(result.countedTokens <= 1000);
});
test('rejects oversized essential input and invalid counts', async () => {
  await assert.rejects(selectWithinBudget('x'.repeat(5000),'question',[],[],s=>s.length), /essential_input_too_large/);
  await assert.rejects(selectWithinBudget('instructions','question',[],[],()=>NaN), /invalid_token_count/);
});
