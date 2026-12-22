/**
 * Builds a deterministic semantic SKU in uppercase [COL]-[SLUG]-[STY]-[CLR]-[SZ].
 * Throws if segments are missing, contain invalid characters outside [A-Z0-9], or exceed 32 chars.
 */
export function buildSku({ collectionCode, designCode, styleCode, colorCode, size } = {}) {
  const segments = [
    { name: 'collectionCode', value: collectionCode },
    { name: 'designCode', value: designCode },
    { name: 'styleCode', value: styleCode },
    { name: 'colorCode', value: colorCode },
    { name: 'size', value: size }
  ];

  for (const { name, value } of segments) {
    if (value === undefined || value === null || value === '' || typeof value !== 'string') {
      throw new Error(`SKU segment "${name}" is required and must be a non-empty string`);
    }
    if (!/^[A-Z0-9]+$/.test(value)) {
      throw new Error(`SKU segment "${name}" contains invalid characters: "${value}". Must match [A-Z0-9].`);
    }
  }

  const sku = `${collectionCode}-${designCode}-${styleCode}-${colorCode}-${size}`;
  if (sku.length > 32) {
    throw new Error(`SKU "${sku}" exceeds maximum allowed length of 32 characters (length: ${sku.length}).`);
  }

  return sku;
}

/**
 * Expands instruction configuration into all valid variant combinations.
 * Guarantees duplicate SKU detection and hard Etsy cap enforcement (<= 400 variants).
 */
export function expandVariants(instructions) {
  if (!instructions || typeof instructions !== 'object') {
    throw new Error('Instructions must be a valid object');
  }

  const skuMeta = instructions.sku_meta || instructions.skuMeta;
  if (!skuMeta) {
    throw new Error('Missing sku_meta in instructions');
  }

  const collectionCode = skuMeta.collection_code ?? skuMeta.collectionCode;
  const designCode = skuMeta.design_code ?? skuMeta.designCode;

  const productConfig = instructions.product_config || instructions.productConfig;
  if (!productConfig) {
    throw new Error('Missing product_config in instructions');
  }

  const blankKey = productConfig.blank_key;
  const styles = productConfig.styles || [];
  const colorGroups = productConfig.color_groups || productConfig.colorGroups || {};
  const sizes = productConfig.sizes || [];

  const garmentGroupKeys = ['dark_garments', 'light_garments'];
  const variants = [];
  const seenSkus = new Set();

  for (const style of styles) {
    const styleCode = style.code;
    const styleLabel = style.label;
    const basePrice = typeof style.price_usd === 'number' ? style.price_usd : (style.priceUsd ?? 0);
    const upcharge2xl = typeof style['2xl_upcharge_usd'] === 'number'
      ? style['2xl_upcharge_usd']
      : (style['2xlUpchargeUsd'] ?? 0);
    const sizeUpcharges = style.size_upcharges_usd || style.sizeUpchargesUsd || {};

    for (const garmentGroup of garmentGroupKeys) {
      const colors = colorGroups[garmentGroup] || [];
      for (const colorCode of colors) {
        for (const size of sizes) {
          const sku = buildSku({
            collectionCode,
            designCode,
            styleCode,
            colorCode,
            size
          });

          if (seenSkus.has(sku)) {
            throw new Error(`Duplicate SKU detected: ${sku}`);
          }
          seenSkus.add(sku);

          let priceUsd = basePrice;
          if (sizeUpcharges[size] !== undefined && typeof sizeUpcharges[size] === 'number') {
            priceUsd = basePrice + sizeUpcharges[size];
          } else if ((size === '2XL' || size === '3XL') && upcharge2xl > 0) {
            priceUsd = basePrice + upcharge2xl;
          }

          variants.push({
            sku,
            blankKey,
            styleCode,
            styleLabel,
            colorCode,
            garmentGroup,
            size,
            priceUsd: Number(priceUsd.toFixed(2))
          });

          if (variants.length > 400) {
            throw new Error(`Total expanded variants exceeds Etsy maximum limit of 400 (found ${variants.length})`);
          }
        }
      }
    }
  }

  return variants;
}
