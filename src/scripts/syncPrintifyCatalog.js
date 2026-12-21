import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalogMap, COLOR_NAME_MAP } from '../utils/printifyCatalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function syncPrintifyCatalog() {
  const token = process.env.PRINTIFY_API_TOKEN;
  const blueprintId = process.env.PRINTIFY_BLUEPRINT_ID || '145';
  const printProviderId = process.env.PRINTIFY_PRINT_PROVIDER_ID;

  if (!token) {
    throw new Error('Environment variable PRINTIFY_API_TOKEN is required.');
  }
  if (!printProviderId) {
    throw new Error('Environment variable PRINTIFY_PRINT_PROVIDER_ID is required.');
  }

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
  const variants = data.variants || [];

  // Use all standard catalog colors and sizes typically configured for Gildan 64000
  const requiredColors = Object.keys(COLOR_NAME_MAP);
  const requiredSizes = ['S', 'M', 'L', 'XL', '2XL', '3XL'];

  const catalogMap = buildCatalogMap({
    variants,
    requiredColors,
    requiredSizes
  });

  const configDir = path.join(__dirname, '../../config');
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  const outputPath = path.join(configDir, 'printify_catalog_map.json');
  fs.writeFileSync(outputPath, JSON.stringify(catalogMap, null, 2), 'utf8');
  console.log(`Successfully synced Printify catalog map to ${outputPath}`);
}

// Execute directly if run via CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  syncPrintifyCatalog().catch(err => {
    console.error('Error syncing Printify catalog:', err.message);
    process.exit(1);
  });
}
