import { describe, it, expect } from 'vitest';
import { buildCatalogMap, buildMultiBlankCatalogMap, COLOR_NAME_MAP, PLACEMENT_PRESETS } from '../src/utils/printifyCatalog.js';

describe('printifyCatalog utils', () => {
  describe('PLACEMENT_PRESETS', () => {
    it('defines center_chest and full_back presets correctly', () => {
      expect(PLACEMENT_PRESETS.center_chest).toBeDefined();
      expect(PLACEMENT_PRESETS.center_chest.x).toBe(0.5);
      expect(PLACEMENT_PRESETS.center_chest.scale).toBeGreaterThan(0);

      expect(PLACEMENT_PRESETS.full_back).toBeDefined();
      expect(PLACEMENT_PRESETS.full_back.y).toBe(0.45);
    });

    it('defines left_chest_pocket with valid normalized coordinates and metadata', () => {
      const lcp = PLACEMENT_PRESETS.left_chest_pocket;
      expect(lcp).toBeDefined();
      expect(lcp.x).toBeGreaterThanOrEqual(0);
      expect(lcp.x).toBeLessThanOrEqual(1);
      expect(lcp.y).toBeGreaterThanOrEqual(0);
      expect(lcp.y).toBeLessThanOrEqual(1);
      expect(lcp.scale).toBeGreaterThan(0);
      expect(lcp.sourceCanvas).toBeDefined();
      expect(lcp.emblem).toBeDefined();
    });

    it('defines drinkware presets wrap, front_side, and back_side correctly', () => {
      expect(PLACEMENT_PRESETS.wrap).toBeDefined();
      expect(PLACEMENT_PRESETS.wrap.x).toBe(0.5);
      expect(PLACEMENT_PRESETS.wrap.scale).toBe(1.0);

      expect(PLACEMENT_PRESETS.front_side).toBeDefined();
      expect(PLACEMENT_PRESETS.front_side.x).toBe(0.25);

      expect(PLACEMENT_PRESETS.back_side).toBeDefined();
      expect(PLACEMENT_PRESETS.back_side.x).toBe(0.75);
    });
  });

  describe('buildCatalogMap', () => {
    it('accurately maps mock Printify variant payloads to nested color/size variant IDs', () => {
      const mockVariants = [
        { id: 101, options: { color: 'Black', size: 'S' } },
        { id: 102, options: { color: 'Black', size: 'M' } },
        { id: 201, options: { color: 'White', size: 'S' } },
        { id: 202, options: { color: 'White', size: 'M' } }
      ];

      const requiredColors = ['BLK', 'WHT'];
      const requiredSizes = ['S', 'M'];

      const map = buildCatalogMap({
        variants: mockVariants,
        requiredColors,
        requiredSizes
      });

      expect(map).toEqual({
        BLK: {
          S: 101,
          M: 102
        },
        WHT: {
          S: 201,
          M: 202
        }
      });
    });

    it('normalizes drinkware size variants (e.g. "11oz", "15oz") to 11OZ and 15OZ', () => {
      const mockVariants = [
        { id: 301, options: { color: 'White', size: '11oz' } },
        { id: 302, options: { color: 'White', size: '15 oz' } },
        { id: 303, options: { color: 'Black', size: '11oz' } },
        { id: 304, options: { color: 'Black', size: '15OZ' } }
      ];

      const requiredColors = ['WHT', 'BLK'];
      const requiredSizes = ['11OZ', '15OZ'];

      const map = buildCatalogMap({
        variants: mockVariants,
        requiredColors,
        requiredSizes
      });

      expect(map).toEqual({
        WHT: {
          '11OZ': 301,
          '15OZ': 302
        },
        BLK: {
          '11OZ': 303,
          '15OZ': 304
        }
      });
    });

    it('throws an error naming unmapped color/size combinations', () => {
      const mockVariants = [
        { id: 101, options: { color: 'Black', size: 'S' } }
      ];

      const requiredColors = ['BLK', 'WHT'];
      const requiredSizes = ['S', 'M'];

      expect(() =>
        buildCatalogMap({
          variants: mockVariants,
          requiredColors,
          requiredSizes
        })
      ).toThrow(/Missing required Printify variant IDs for color\/size combinations: BLK\/M, WHT\/S, WHT\/M/);
    });
  });

  describe('buildMultiBlankCatalogMap', () => {
    it('outputs a structured blanks map containing both gildan_64000 and ceramic_mug with placement presets', () => {
      const blankEntries = {
        gildan_64000: {
          blueprint_id: 145,
          print_provider_id: 1,
          variants: { BLK: { S: 101 } },
          placements: ['center_chest', 'full_back']
        },
        ceramic_mug: {
          blueprint_id: 68,
          print_provider_id: 2,
          variants: { WHT: { '11OZ': 501 } },
          placements: ['wrap', 'front_side', 'back_side']
        }
      };

      const multiMap = buildMultiBlankCatalogMap(blankEntries);

      expect(multiMap.schema_version).toBe('1.0');
      expect(multiMap.blanks).toBeDefined();
      expect(multiMap.blanks.gildan_64000).toBeDefined();
      expect(multiMap.blanks.gildan_64000.blueprint_id).toBe(145);
      expect(multiMap.blanks.gildan_64000.print_provider_id).toBe(1);
      expect(multiMap.blanks.gildan_64000.placements.center_chest).toEqual(PLACEMENT_PRESETS.center_chest);

      expect(multiMap.blanks.ceramic_mug).toBeDefined();
      expect(multiMap.blanks.ceramic_mug.blueprint_id).toBe(68);
      expect(multiMap.blanks.ceramic_mug.print_provider_id).toBe(2);
      expect(multiMap.blanks.ceramic_mug.placements.wrap).toEqual(PLACEMENT_PRESETS.wrap);
      expect(multiMap.blanks.ceramic_mug.placements.front_side).toEqual(PLACEMENT_PRESETS.front_side);
      expect(multiMap.blanks.ceramic_mug.placements.back_side).toEqual(PLACEMENT_PRESETS.back_side);
    });
  });
});
