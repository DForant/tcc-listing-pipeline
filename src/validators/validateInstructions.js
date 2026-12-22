import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getBlankConfig } from '../utils/blankRegistry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, '../../schemas/instructions.schema.json');
const schemaJson = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);

const validateAjv = ajv.compile(schemaJson);

export function validateInstructions(data) {
  const errors = [];
  const validAjv = validateAjv(data);

  if (!validAjv && validateAjv.errors) {
    for (const err of validateAjv.errors) {
      errors.push({
        path: err.instancePath || '/',
        message: err.message,
        keyword: err.keyword
      });
    }
  }

  // Semantic cross-field validations only if product_config is valid structure
  if (data && data.product_config) {
    const pc = data.product_config;
    let blankConfig = null;

    try {
      blankConfig = getBlankConfig(pc.blank_key);
    } catch (e) {
      errors.push({
        path: '/product_config/blank_key',
        message: e.message,
        keyword: 'semantic'
      });
    }

    if (blankConfig) {
      // Validate sizes against blank config
      if (Array.isArray(pc.sizes)) {
        for (let i = 0; i < pc.sizes.length; i++) {
          const size = pc.sizes[i];
          if (!blankConfig.sizes.includes(size)) {
            errors.push({
              path: `/product_config/sizes/${i}`,
              message: `Size "${size}" is not supported by blank "${pc.blank_key}"`,
              keyword: 'semantic'
            });
          }
        }
      }

      if (pc.color_groups) {
        const dark = pc.color_groups.dark_garments || [];
        const light = pc.color_groups.light_garments || [];

        for (let i = 0; i < dark.length; i++) {
          const color = dark[i];
          if (!blankConfig.colors.includes(color)) {
            errors.push({
              path: `/product_config/color_groups/dark_garments/${i}`,
              message: `Color "${color}" is not supported by blank "${pc.blank_key}"`,
              keyword: 'semantic'
            });
          }
        }

        for (let i = 0; i < light.length; i++) {
          const color = light[i];
          if (!blankConfig.colors.includes(color)) {
            errors.push({
              path: `/product_config/color_groups/light_garments/${i}`,
              message: `Color "${color}" is not supported by blank "${pc.blank_key}"`,
              keyword: 'semantic'
            });
          }
        }

        // At least one color must exist across dark_garments / light_garments
        if (dark.length === 0 && light.length === 0) {
          errors.push({
            path: '/product_config/color_groups',
            message: 'At least one color must exist across dark_garments or light_garments',
            keyword: 'semantic'
          });
        }

        // No color code may appear in both dark_garments and light_garments
        const intersection = dark.filter(c => light.includes(c));
        if (intersection.length > 0) {
          errors.push({
            path: '/product_config/color_groups',
            message: `Colors cannot appear in both dark and light groups: ${intersection.join(', ')}`,
            keyword: 'semantic'
          });
        }

        // If dark_garments is non-empty, every configured print area must define dark_garments PNG path
        // Same for light_garments
        if (pc.styles && Array.isArray(pc.styles)) {
          const styleCodes = new Set();
          for (let i = 0; i < pc.styles.length; i++) {
            const style = pc.styles[i];
            if (style.code) {
              if (styleCodes.has(style.code)) {
                errors.push({
                  path: `/product_config/styles/${i}/code`,
                  message: `Duplicate style code found: ${style.code}`,
                  keyword: 'semantic'
                });
              } else {
                styleCodes.add(style.code);
              }
            }

            if (style.print_areas) {
              for (const [areaKey, areaObj] of Object.entries(style.print_areas)) {
                if (areaObj.placement && !blankConfig.placements.includes(areaObj.placement)) {
                  errors.push({
                    path: `/product_config/styles/${i}/print_areas/${areaKey}/placement`,
                    message: `Placement "${areaObj.placement}" is not supported by blank "${pc.blank_key}"`,
                    keyword: 'semantic'
                  });
                }

                if (dark.length > 0 && (!areaObj.dark_garments || typeof areaObj.dark_garments !== 'string')) {
                  errors.push({
                    path: `/product_config/styles/${i}/print_areas/${areaKey}/dark_garments`,
                    message: `Print area ${areaKey} must specify dark_garments png path when dark colors are configured`,
                    keyword: 'semantic'
                  });
                }
                if (light.length > 0 && (!areaObj.light_garments || typeof areaObj.light_garments !== 'string')) {
                  errors.push({
                    path: `/product_config/styles/${i}/print_areas/${areaKey}/wrap`,
                    message: `Print area ${areaKey} must specify light_garments png path when light colors are configured`,
                    keyword: 'semantic'
                  });
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
