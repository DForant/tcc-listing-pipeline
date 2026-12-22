import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalogMap, buildMultiBlankCatalogMap } from '../utils/printifyCatalog.js';
import { getAllBlanks, getBlankConfig } from '../utils/blankRegistry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function fetchPrintifyVariants(token, blueprintId, printProviderId) {
  const url = `https://api.printify.com/v1/catalog/blueprints/${blueprintId}/print_providers/${printProviderId}/variants.json`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      'User-Agent': 'TCC-Listing-Pipeline/1.0'
    }
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Failed to fetch Printify variants (${response.status} ${response.statusText}): ${text}`);
  }

  const data = await response.json();
  return data.variants || [];
}

export async function syncPrintifyCatalog() {
  const token = process.env.PRINTIFY_API_TOKEN;
  if (!token) {
    throw new Error('Environment variable PRINTIFY_API_TOKEN is required.');
  }

  // Parse CLI args for --blank=<blank_key>
  let targetBlankKey = null;
  for (const arg of process.argv) {
    if (arg.startsWith('--blank=')) {
      targetBlankKey = arg.split('=')[1];
    }
  }

  const allBlanks = getAllBlanks();
  const blankKeysToSync = targetBlankKey ? [targetBlankKey] : Object.keys(allBlanks);

  const blankEntries = {};

  for (const blankKey of blankKeysToSync) {
    const blankConfig = getBlankConfig(blankKey);
    const blueprintId = blankConfig.blueprint_id;

    // Determine print provider id: check env PRINTIFY_PROVIDER_<UPPER> or PRINTIFY_PRINT_PROVIDER_ID for gildan_64000 or blankConfig.default_print_provider_id
    const upperKey = blankKey.toUpperCase();
    const envProviderId = process.env[`PRINTIFY_PROVIDER_${upperKey}`] ||
      (blankKey === 'gildan_64000' ? process.env.PRINTIFY_PRINT_PROVIDER_ID : null) ||
      blankConfig.default_print_provider_id;

    if (!envProviderId) {
      console.warn(`Skipping blank "${blankKey}": No print provider ID configured in environment or blank config.`);
      continue;
    }

    console.log(`Fetching variants for blank "${blankKey}" (blueprint ${blueprintId}, provider ${envProviderId})...`);
    const variants = await fetchPrintifyVariants(token, blueprintId, envProviderId);

    const catalogMap = buildCatalogMap({
      variants,
      requiredColors: blankConfig.colors,
      requiredSizes: blankConfig.sizes
    });

    blankEntries[blankKey] = {
      blueprint_id: blueprintId,
      print_provider_id: Number(envProviderId),
      variants: catalogMap,
      placements: blankConfig.placements
    };
  }

  // If we already have an existing printify_catalog_map.json, merge any blanks we didn't update
  const configDir = path.join(__dirname, '../../config');
  const outputPath = path.join(configDir, 'print_catalog_map.json') === path.join(configDir, 'printify_catalog_map.json') ? path.join(configDir, 'printify_catalog_map.json') : path.join(configDir, 'printify_catalog_map.json');

  let existingBlanks = {};
  if (fs.existsSync(outputPath)) {
    try {
      const existingData = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
      if (existingData && existingData.blanks) {
        existingBlanks = existingData.blanks;
      }
    } catch (e) {
      // Ignore parse errors if file is corrupt/empty
    }
  }

  const mergedBlankEntries = {
    ...existingBlanks,
    ...blankEntries
  };

  const multiCatalogMap = buildMultiBlankCatalogMap(mergedBlankEntries);

  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, JSON.stringify(multiCatalogMap, null, 2), 'utf8');
  console.log(`Successfully synced Printify multi-blank catalog map to ${outputPath}`);
}

// Execute directly if run via CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  syncPrintifyCatalog().catch(err => {
    console.error('Error syncing Printify catalog:', err.message);
    process.exit(1);
  });
}
