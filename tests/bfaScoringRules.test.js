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
      ['fgm', 0.25],
      ['tpm', 0.5],
      ['to', -1.5],
      ['pf', -0.25],
      ['ftmi', -0.05],
      ['stl', 2],
      ['blk', 2],
      ['dd', 2],
      ['bonus_pt_40p', 2],
      ['td', 3],
      ['bonus_pt_50p', 3],
      ['bonus_reb_20p', 4],
      ['bonus_ast_14p', 4],
      ['tf', 0.69],
      ['ff', -1]
    ]
  );
});

test('14+ assist bonus is labeled and grouped with scoring bonuses', () => {
  assert.equal(labelForScoringKey('bonus_ast_14p'), '14+ Assist Game');
  assert.equal(groupForScoringKey('bonus_ast_14p'), 'bonuses');
});


test('scoring groups put common events before milestones and rare fouls', () => {
  assert.equal(groupForScoringKey('pts'), 'common');
  assert.equal(groupForScoringKey('pf'), 'common');
  assert.equal(groupForScoringKey('bonus_pt_40p'), 'bonuses');
  assert.equal(groupForScoringKey('tf'), 'rare');
});
