import { describe, it, expect } from 'vitest';
import { getAllBlanks, getSupportedBlankKeys, getBlankConfig } from '../src/utils/blankRegistry.js';

describe('blankRegistry', () => {
  it('getSupportedBlankKeys includes gildan_64000, gildan_18000, and ceramic_mug', () => {
    const keys = getSupportedBlankKeys();
    expect(keys).toContain('gildan_64000');
    expect(keys).toContain('gildan_18000');
    expect(keys).toContain('ceramic_mug');
  });

  it('getBlankConfig("ceramic_mug") returns drinkware category and 11OZ/15OZ sizes', () => {
    const config = getBlankConfig('ceramic_mug');
    expect(config).toBeDefined();
    expect(config.category).toBe('drinkware');
    expect(config.sizes).toEqual(['11OZ', '15OZ']);
    expect(config.blueprint_id).toBe(68);
  });

  it('getBlankConfig("unknown_blank") throws a descriptive error', () => {
    expect(() => getBlankConfig('unknown_blank')).toThrow(
      /Unknown blank key "unknown_blank". Valid keys are: /
    );
  });
});
