import { getAllBlankKeys, getBlankConfig } from './blankRegistry.js';

export const COLOR_NAME_MAP = {
  BLK: 'Black',
  WHT: 'White',
  DHEATH: 'Dark Heather',
  NVY: 'Navy',
  SGRY: 'Sport Grey',
  LBLUE: 'Light Blue',
  SND: 'Sand',
  NAT: 'Natural',
  FRST: 'Forest Green',
  RED: 'Red',
  RBLUE: 'Royal'
};

export const PLACEMENT_PRESETS = {
  center_chest: {
    x: 0.5,
    y: 0.4,
    scale: 0.85,
    angle: 0
  },
  full_back: {
    x: 0.5,
    y: 0.45,
    scale: 0.9,
    angle: 0
  },
  left_chest_pocket: {
    x: 2850 / 4500,
    y: 624 / 5400,
    scale: 1095 / 4500,
    angle: 0,
    sourceCanvas: { width: 4500, height: 5400 },
    emblem: { width: 1095, height: 1095, x: 2850, y: 624 }
  },
  wrap: {
    x: 0.5,
    y: 0.5,
    scale: 1.0,
    angle: 0
  },
  front_side: {
    x: 0.25,
    y: 0.5,
    scale: 0.45,
    angle: 0
  },
  back_side: {
    x: 0.75,
    y: 0.5,
    scale: 0.45,
    angle: 0
  }
};

/**
 * Parses Printify's variants array into { [colorCode]: { [size]: variantId } }.
 * Fails fast with a clear Error listing any unmapped colorCode / size combinations.
 */
export function buildCatalogMap({ variants, requiredColors, requiredSizes }) {
  if (!Array.isArray(variants)) {
    throw new Error('Variants must be an array');
  }
  if (!Array.isArray(requiredColors) || !Array.isArray(requiredSizes)) {
    throw new Error('requiredColors and requiredSizes must be arrays');
  }

  // Create reverse map for printify color title -> colorCode
  const titleToCode = {};
  for (const [code, title] of Object.entries(COLOR_NAME_MAP)) {
    titleToCode[title.toLowerCase()] = code;
  }

  // Index incoming Printify variants by [colorCode][size] = id
  const printifyIndex = {};

  for (const v of variants) {
    if (!v || !v.options) continue;
    const printifyColorTitle = String(v.options.color || '').trim().toLowerCase();
    let rawSize = String(v.options.size || '').trim().toUpperCase();
    
    // Normalize drinkware / apparel sizes if needed
    let printifySize = rawSize;
    if (rawSize === '11OZ' || rawSize === '11 OZ' || rawSize === '11-OZ' || rawSize === '11OUNCES' || rawSize === '11 OZ.') {
      printifySize = '11OZ';
    } else if (rawSize === '15OZ' || rawSize === '15 OZ' || rawSize === '15-OZ' || rawSize === '15OUNCES' || rawSize === '15 OZ.') {
      printifySize = '15OZ';
    } else {
      printifySize = rawSize.replace(/\s+/g, '');
    }

    const colorCode = titleToCode[printifyColorTitle];
    if (colorCode && printifySize && v.id) {
      if (!printifyIndex[colorCode]) {
        printifyIndex[colorCode] = {};
      }
      printifyIndex[colorCode][printifySize] = v.id;
    }
  }

  const missing = [];
  const result = {};

  for (const colorCode of requiredColors) {
    result[colorCode] = {};
    for (const size of requiredSizes) {
      const variantId = printifyIndex[colorCode]?.[size];
      if (variantId === undefined) {
        missing.push(`${colorCode}/${size}`);
      } else {
        result[colorCode][size] = variantId;
      }
    }
  }

  if (missing.length > 0) {
    throw new Error(`Missing required Printify variant IDs for color/size combinations: ${missing.join(', ')}`);
  }

  return result;
}

/**
 * Builds a unified multi-blank catalog map containing schema version, blanks variants, and placement presets.
 */
export function buildMultiBlankCatalogMap(blankEntries) {
  if (!blankEntries || typeof blankEntries !== 'object') {
    throw new Error('blankEntries must be a valid object');
  }

  const blanksResult = {};

  for (const [blankKey, config] of Object.entries(blankEntries)) {
    const blueprintId = config.blueprint_id;
    const printProviderId = config.print_provider_id;
    const variants = config.variants || {};
    const placementsList = config.placements || [];

    const placementsObj = {};
    for (const pKey of placementsList) {
      if (PLACEMENT_PRESETS[pKey]) {
        placementsObj[pKey] = PLACEMENT_PRESETS[pKey];
      }
    }

    blanksResult[blankKey] = {
      blueprint_id: blueprintId,
      print_provider_id: printProviderId,
      variants,
      placements: placementsObj
    };
  }

  return {
    schema_version: "1.0",
    blanks: blanksResult
  };
}
