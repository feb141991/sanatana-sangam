import { describe, expect, it } from 'vitest';
import { baselineUsesEvaluator } from '../materialize';

describe('evaluator replacement preserves independent canonical readings', () => {
  it('replaces the Yogini Vaishnava baseline but retains its Smarta reading', () => {
    expect(baselineUsesEvaluator({slug:'yogini-ekadashi',ruleKey:'yogini-ekadashi::vaishnava_vidhava'})).toBe(true);
    expect(baselineUsesEvaluator({slug:'yogini-ekadashi',ruleKey:'yogini-ekadashi::smarta'})).toBe(false);
  });
  it('still routes generic Ekadashi and both named Janmashtami readings through their evaluators', () => {
    expect(baselineUsesEvaluator({slug:'ekadashi',ruleKey:'ekadashi'})).toBe(true);
    expect(baselineUsesEvaluator({slug:'krishna-janmashtami',ruleKey:'krishna-janmashtami::smarta_nishita'})).toBe(true);
    expect(baselineUsesEvaluator({slug:'krishna-janmashtami',ruleKey:'krishna-janmashtami::gaudiya_iskcon'})).toBe(true);
  });
  it('does not capture unrelated names or an unimplemented tradition variant', () => {
    expect(baselineUsesEvaluator({slug:'kamada-ekadashi',ruleKey:'kamada-ekadashi'})).toBe(false);
    expect(baselineUsesEvaluator({slug:'yogini-ekadashi',ruleKey:'yogini-ekadashi::sri_vaishnava'})).toBe(false);
  });
});
