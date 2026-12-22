import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const blanksPath = path.join(__dirname, '../../config/blanks.json');

let blanksCache = null;

export function getAllBlanks() {
  if (!blanksCache) {
    if (!fs.existsSync(blanksPath)) {
      throw new Error(`Blanks configuration file not found at ${blanksPath}`);
    }
    const raw = fs.readFileSync(blanksPath, 'utf8');
    blanksCache = JSON.parse(raw);
  }
  return blanksCache;
}

export function getSupportedBlankKeys() {
  const blanks = getAllBlanks();
  return Object.keys(blanks);
}

export function getBlankConfig(blankKey) {
  const blanks = getAllBlanks();
  if (!blankKey || !blanks[blankKey]) {
    const validKeys = Object.keys(blanks).join(', ');
    throw new Error(`Unknown blank key "${blankKey}". Valid keys are: ${validKeys}`);
  }
  return blanks[blankKey];
}
