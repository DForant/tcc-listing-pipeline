import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateInstructions } from '../src/validators/validateInstructions.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatePath = path.join(__dirname, '../templates/instructions.template.json');
const templateData = JSON.parse(fs.readFileSync(templatePath, 'utf8'));

const mugTemplatePath = path.join(__dirname, '../templates/instructions.mug.template.json');
const mugTemplateData = JSON.parse(fs.readFileSync(mugTemplatePath, 'utf8'));

describe('validateInstructions', () => {
  it('should pass validation for the default template', () => {
    const result = validateInstructions(templateData);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should pass validation for the mug template', () => {
    const result = validateInstructions(mugTemplateData);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should fail when a required top-level field is missing', () => {
    const invalid = JSON.parse(JSON.stringify(templateData));
    delete invalid.seo_brief;

    const result = validateInstructions(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.keyword === 'required')).toBe(true);
  });

  it('should fail on invalid color or size codes against schema enum', () => {
    const invalid = JSON.parse(JSON.stringify(templateData));
    invalid.product_config.sizes.push('INVALID_SIZE');

    const result = validateInstructions(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.keyword === 'enum')).toBe(true);
  });

  it('should fail when assigning 11OZ size to gildan_64000 blank via semantic check', () => {
    const invalid = JSON.parse(JSON.stringify(templateData));
    invalid.product_config.sizes.push('11OZ');

    const result = validateInstructions(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.keyword === 'semantic' && e.message.includes('not supported by blank'))).toBe(true);
  });

  it('should fail when assigning center_chest placement to ceramic_mug via semantic check', () => {
    const invalid = JSON.parse(JSON.stringify(mugTemplateData));
    invalid.product_config.styles[0].print_areas.wrap.placement = 'center_chest';

    const result = validateInstructions(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.keyword === 'semantic' && e.message.includes('not supported by blank'))).toBe(true);
  });

  it('should fail with keyword: semantic when dark_garments PNG is missing for dark colors', () => {
    const invalid = JSON.parse(JSON.stringify(templateData));
    delete invalid.product_config.styles[0].print_areas.front.dark_garments;

    const result = validateInstructions(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.keyword === 'semantic')).toBe(true);
  });

  it('should fail when a color code overlaps across dark and light groups', () => {
    const invalid = JSON.parse(JSON.stringify(templateData));
    invalid.product_config.color_groups.light_garments.push('BLK');

    const result = validateInstructions(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.keyword === 'semantic' && e.message.includes('both dark and light'))).toBe(true);
  });

  it('should fail when duplicate style codes exist', () => {
    const invalid = JSON.parse(JSON.stringify(templateData));
    invalid.product_config.styles[1].code = invalid.product_config.styles[0].code;

    const result = validateInstructions(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.keyword === 'semantic' && e.message.includes('Duplicate style code'))).toBe(true);
  });
});
