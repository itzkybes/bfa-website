import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BFA_SCORING_RULES,
  groupForScoringKey,
  labelForScoringKey
} from '../src/lib/utils/scoringLabels.js';

test('BFA scoring rules match the official rulebook values', () => {
  assert.deepEqual(
    BFA_SCORING_RULES.map(({ key, value }) => [key, value]),
    [
      ['pts', 0.7],
      ['reb', 1],
      ['ast', 1],
      ['stl', 2],
      ['blk', 2],
      ['to', -1.5],
      ['dd', 2],
      ['td', 3],
      ['tf', 0.69],
      ['ff', -1],
      ['pf', -0.25],
      ['fgm', 0.25],
      ['ftmi', -0.05],
      ['tpm', 0.5],
      ['bonus_pt_40p', 2],
      ['bonus_pt_50p', 3],
      ['bonus_ast_14p', 4],
      ['bonus_reb_20p', 4]
    ]
  );
});

test('14+ assist bonus is labeled and grouped with scoring bonuses', () => {
  assert.equal(labelForScoringKey('bonus_ast_14p'), '14+ Assist Game');
  assert.equal(groupForScoringKey('bonus_ast_14p'), 'bonuses');
});
