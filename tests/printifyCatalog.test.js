import { describe, it, expect } from 'vitest';
import { buildCatalogMap, COLOR_NAME_MAP, PLACEMENT_PRESETS } from '../src/utils/printifyCatalog.js';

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
});
