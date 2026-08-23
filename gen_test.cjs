// Minimal template generation using CommonJS require
// This attempts to use the compiled template engine

const { generateTemplate } = require('./apps/desktop/lib/main/services/templates/engine/pipeline.js');
const { getBuiltinTemplate } = require('./apps/desktop/lib/main/services/templates/catalog.js');

const templateId = 'agency';
const tpl = getBuiltinTemplate(templateId);

console.log('Template:', tpl ? tpl.name : 'not found');
console.log('Archetype:', tpl?.archetype);

if (tpl) {
  const userPrompt = 'SaaS startup launch landing page. Dark premium tech aesthetic, large hero, feature grid, testimonials, pricing CTA. RULES: Use Design.md, Tailwind CSS, Galaxy UI components. No placeholders. Real content only.';
  
  generateTemplate(templateId, './generated-' + templateId, userPrompt)
    .then(result => {
      console.log('Score:', result.quality.score);
      console.log('Verdict:', result.quality.verdict);
      console.log('Rejected:', result.rejected);
      console.log('Generated to:', result.dest);
    })
    .catch(err => {
      console.error('Error:', err.message);
    });
}