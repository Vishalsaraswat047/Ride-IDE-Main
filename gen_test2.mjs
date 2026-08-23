// Simple template generation test
// Tests if we can import and call the pipeline functions

import { generateTemplate } from './apps/desktop/src/main/services/templates/engine/pipeline.ts';
import { getBuiltinTemplate } from './apps/desktop/src/main/services/templates/catalog.ts';

console.log('Import test successful');

const templateId = 'agency';
const tpl = getBuiltinTemplate(templateId);
console.log('Template found:', tpl ? tpl.name : 'not found');

if (tpl) {
  const prompt = 'SaaS startup launch landing page. Dark premium tech aesthetic, large hero, feature grid, testimonials, pricing CTA. No placeholders. Real content only.';
  const result = await generateTemplate(templateId, './output-' + templateId, prompt);
  console.log('Score:', result.quality.score);
  console.log('Verdict:', result.quality.verdict);
}