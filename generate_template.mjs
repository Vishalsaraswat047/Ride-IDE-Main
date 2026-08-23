// Minimal template generation script
// Uses the RIDE template engine pipeline to generate a landing page

import { generateTemplate } from './apps/desktop/src/main/services/templates/engine/pipeline.js';
import { getBuiltinTemplate } from './apps/desktop/src/main/services/templates/catalog.js';

// Landing page template IDs from catalog
// Using 'agency' as a landing archetype template
const templateId = 'agency';

// Optional user prompt to drive generation
const userPrompt = 'SaaS startup launch landing page with dark premium technology aesthetic, large hero typography, product visualization, feature grid, architecture section, testimonials, pricing and CTA. Use RIDE Design.md rules, Tailwind CSS, and Galaxy UI components.';

async function main() {
  console.log('Starting template generation for:', templateId);
  console.log('User prompt:', userPrompt.substring(0, 60) + '...');
  
  try {
    const result = await generateTemplate(templateId, './generated-templates', userPrompt);
    console.log('Generation complete');
    console.log('Quality score:', result.quality.score);
    console.log('Verdict:', result.quality.verdict);
    console.log('Rejected:', result.rejected);
    if (result.manifest) {
      console.log('Manifest pages:', Object.keys(result.manifest.pages || {}).length);
    }
    console.log('Destination:', result.dest);
  } catch (err) {
    console.error('Generation error:', err.message);
    console.error(err.stack);
  }
}

main();