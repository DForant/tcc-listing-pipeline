import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSku, expandVariants } from '../src/utils/sku.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatePath = path.join(__dirname, '../templates/instructions.template.json');
const templateData = JSON.parse(fs.readFileSync(templatePath, 'utf8'));

const mugTemplatePath = path.join(__dirname, '../templates/instructions.mug.template.json');
const mugTemplateData = JSON.parse(fs.readFileSync(mugTemplatePath, 'utf8'));

describe('buildSku', () => {
  it('formats standard uppercase SKU [COL]-[SLUG]-[STY]-[CLR]-[SZ]', () => {
    const sku = buildSku({
      collectionCode: 'WOC',
      designCode: 'ANGLR',
      styleCode: 'CLB',
      colorCode: 'SND',
      size: '2XL'
    });
    expect(sku).toBe('WOC-ANGLR-CLB-SND-2XL');
  });

  it('throws an error if resulting SKU exceeds 32 characters', () => {
    expect(() =>
      buildSku({
        collectionCode: 'WOC123',
        designCode: 'VERYLONGDESIGN',
        styleCode: 'STYLE1',
        colorCode: 'COLOR1',
        size: '3XL'
      })
    ).toThrow(/exceeds maximum allowed length of 32 characters/);
  });

  it('allows valid SKUs up to exactly 32 characters', () => {
    // 5 + 1 + 8 + 1 + 5 + 1 + 5 + 1 + 5 = 32 chars
    const sku = buildSku({
      collectionCode: 'WOC12',
      designCode: 'ANGLR123',
      styleCode: 'STY01',
      colorCode: 'CLR01',
      size: 'SZ001'
    });
    expect(sku).toHaveLength(32);
    expect(sku).toBe('WOC12-ANGLR123-STY01-CLR01-SZ001');
  });

  it('rejects missing or undefined segments', () => {
    expect(() =>
      buildSku({
        collectionCode: 'WOC',
        designCode: 'ANGLR',
        styleCode: 'CLB',
        colorCode: 'SND'
      })
    ).toThrow(/SKU segment "size" is required/);

    expect(() => buildSku()).toThrow(/SKU segment "collectionCode" is required/);
  });

  it('rejects segments containing characters outside [A-Z0-9]', () => {
    expect(() =>
      buildSku({
        collectionCode: 'woc',
        designCode: 'ANGLR',
        styleCode: 'CLB',
        colorCode: 'SND',
        size: '2XL'
      })
    ).toThrow(/Must match \[A-Z0-9\]/);

    expect(() =>
      buildSku({
        collectionCode: 'WOC',
        designCode: 'ANG-LR',
        styleCode: 'CLB',
        colorCode: 'SND',
        size: '2XL'
      })
    ).toThrow(/Must match \[A-Z0-9\]/);

    expect(() =>
      buildSku({
        collectionCode: 'WOC',
        designCode: 'ANGLR',
        styleCode: 'CLB',
        colorCode: 'SN D',
        size: '2XL'
      })
    ).toThrow(/Must match \[A-Z0-9\]/);
  });
});

describe('expandVariants', () => {
  it('accurately expands template variants with correct pricing, blankKey, and upcharges', () => {
    const variants = expandVariants(templateData);

    // 2 styles * 4 colors (2 dark + 2 light) * 5 sizes = 40 variants
    expect(variants).toHaveLength(40);

    // Check blankKey included
    expect(variants[0].blankKey).toBe('gildan_64000');

    // Check standard price on FRT (Front Only)
    const frtMedium = variants.find(v => v.sku === 'WOC-ANGLR-FRT-BLK-M');
    expect(frtMedium).toBeDefined();
    expect(frtMedium.priceUsd).toBe(22.99);
    expect(frtMedium.styleLabel).toBe('Front Only');
    expect(frtMedium.garmentGroup).toBe('dark_garments');

    // Check 2XL upcharge on FRT (22.99 + 2.50 = 25.49)
    const frt2XL = variants.find(v => v.sku === 'WOC-ANGLR-FRT-BLK-2XL');
    expect(frt2XL).toBeDefined();
    expect(frt2XL.priceUsd).toBe(25.49);

    // Check standard price on CLB (Club Style)
    const clbSmall = variants.find(v => v.sku === 'WOC-ANGLR-CLB-SND-S');
    expect(clbSmall).toBeDefined();
    expect(clbSmall.priceUsd).toBe(26.99);
    expect(clbSmall.garmentGroup).toBe('light_garments');

    // Check 2XL upcharge on CLB (26.99 + 3.00 = 29.99)
    const clb2XL = variants.find(v => v.sku === 'WOC-ANGLR-CLB-NAT-2XL');
    expect(clb2XL).toBeDefined();
    expect(clb2XL.priceUsd).toBe(29.99);
  });

  it('applies 2XL upcharge to 3XL variants as well', () => {
    const instructions = JSON.parse(JSON.stringify(templateData));
    instructions.product_config.sizes.push('3XL');

    const variants = expandVariants(instructions);
    const frt3XL = variants.find(v => v.sku === 'WOC-ANGLR-FRT-BLK-3XL');
    expect(frt3XL).toBeDefined();
    expect(frt3XL.priceUsd).toBe(25.49);
  });

  it('expands ceramic_mug template with 11OZ base price and 15OZ size_upcharges_usd', () => {
    const variants = expandVariants(mugTemplateData);
    expect(variants).toHaveLength(2);
    expect(variants[0].blankKey).toBe('ceramic_mug');

    const mug11oz = variants.find(v => v.size === '11OZ');
    expect(mug11oz).toBeDefined();
    expect(mug11oz.priceUsd).toBe(16.99);
    expect(mug11oz.sku).toBe('WOC-MUG01-WRP-WHT-11OZ');

    const mug15oz = variants.find(v => v.size === '15OZ');
    expect(mug15oz).toBeDefined();
    expect(mug15oz.priceUsd).toBe(19.99); // 16.99 + 3.00
    expect(mug15oz.sku).toBe('WOC-MUG01-WRP-WHT-15OZ');
  });

  it('takes size_upcharges_usd precedence over 2xl_upcharge_usd when both are present', () => {
    const instructions = JSON.parse(JSON.stringify(templateData));
    instructions.product_config.styles[0]['2xl_upcharge_usd'] = 2.50;
    instructions.product_config.styles[0].size_upcharges_usd = { '2XL': 5.00 };

    const variants = expandVariants(instructions);
    const frt2XL = variants.find(v => v.sku === 'WOC-ANGLR-FRT-BLK-2XL');
    expect(frt2XL).toBeDefined();
    // base 22.99 + 5.00 (size_upcharges_usd precedence) = 27.99
    expect(frt2XL.priceUsd).toBe(27.99);
  });

  it('throws an error if duplicate SKUs are generated', () => {
    const instructions = JSON.parse(JSON.stringify(templateData));
    instructions.product_config.sizes.push('S'); // Duplicate size 'S'

    expect(() => expandVariants(instructions)).toThrow(/Duplicate SKU detected/);
  });

  it('throws an error if total variants exceed Etsy 400 cap', () => {
    const instructions = JSON.parse(JSON.stringify(templateData));
    instructions.product_config.styles = [
      { code: 'S1', label: 'Style 1', price_usd: 20, '2xl_upcharge_usd': 2 },
      { code: 'S2', label: 'Style 2', price_usd: 20, '2xl_upcharge_usd': 2 },
      { code: 'S3', label: 'Style 3', price_usd: 20, '2xl_upcharge_usd': 2 },
      { code: 'S4', label: 'Style 4', price_usd: 20, '2xl_upcharge_usd': 2 },
      { code: 'S5', label: 'Style 5', price_usd: 20, '2xl_upcharge_usd': 2 }
    ];
    instructions.product_config.color_groups = {
      dark_garments: ['D1', 'D2', 'D3', 'D4', 'D5'],
      light_garments: ['L1', 'L2', 'L3', 'L4', 'L5']
    };
    instructions.product_config.sizes = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL'];

    expect(() => expandVariants(instructions)).toThrow(/exceeds Etsy maximum limit of 400/);
  });

  it('throws an error if instructions or required top sections are invalid', () => {
    expect(() => expandVariants(null)).toThrow(/Instructions must be a valid object/);
    expect(() => expandVariants({})).toThrow(/Missing sku_meta/);
    expect(() => expandVariants({ sku_meta: { collection_code: 'WOC', design_code: 'ANGLR' } })).toThrow(
      /Missing product_config/
    );
  });
});
