// Template generation script
// Runs within the RIDE desktop project context
// Uses the pipeline to generate landing page templates

import '@site/src/renderer/css'; // ensure Tailwind is initialized

// Import the pipeline after deps are loaded
import { generateTemplate } from './apps/desktop/src/main/services/templates/engine/pipeline.ts';
import { getBuiltinTemplate } from './apps/desktop/src/main/services/templates/catalog.ts';

// Landing page template categories from the master catalog
// First batch: landing pages
const landingTemplates = [
  { id: 'ai-startup', name: 'AI Startup Launch', prompt: 'Dark premium technology aesthetic, large hero typography, product visualization, feature grid, architecture section, testimonials, pricing and CTA.' },
  { id: 'fintech-launch', name: 'Fintech Launch', prompt: 'Trust-focused white interface, financial data visualization, security section, product features, pricing and signup.' },
  { id: 'dev-tool-launch', name: 'Developer Tool Launch', prompt: 'Developer-focused dark interface with code blocks, terminal visuals, API examples and documentation CTA.' },
  { id: 'fashion-launch', name: 'Fashion Brand Launch', prompt: 'Editorial photography, oversized typography, asymmetric layouts and immersive product imagery.' },
  { id: 'arch-studio', name: 'Architecture Studio', prompt: 'Minimal editorial composition with project photography and case studies.' },
  { id: 'education-platform', name: 'Education Platform', prompt: 'Friendly but professional design with course cards, instructors, outcomes, testimonials and enrollment CTA.' },
  { id: 'productivity-saas', name: 'Productivity SaaS', prompt: 'Clean productivity interface with animated dashboard preview and workflow explanation.' },
  { id: 'ecom-product', name: 'E-commerce Product Launch', prompt: 'Product-first hero, specifications, benefits, reviews, pricing and purchase CTA.' },
];

async function generateLandingTemplates() {
  console.log('=== RIDE Template Generation: Landing Pages ===\n');
  console('Generating', landingTemplates.length, 'landing page templates...\n');
  
  for (const template of landingTemplates) {
    console.log(`Generating: ${template.name}`);
    
    try {
      const tpl = getBuiltinTemplate(template.id);
      if (!tpl) {
        console.log(`  SKIP: Template ${template.id} not found in catalog`);
        continue;
      }
      
      console.log(`  Template: ${tpl.name}, Archetype: ${tpl.archetype}`);
      
      const result = await generateTemplate(
        template.id,
        `./generated-${template.id}`,
        template.prompt
      );
      
      console.log(`  Score: ${result.quality.score}/100`);
      console.log(`  Verdict: ${result.quality.verdict}`);
      console.log(`  Rejected: ${result.rejected}`);
      
      if (!result.rejected && result.manifest) {
        const pageCount = Object.keys(result.manifest.pages || {}).length;
        console.log(`  Pages generated: ${pageCount}`);
        console.log(`  Manifest: TEMPLATE_MANIFEST.json written`);
      }
      
      if (result.rejected) {
        console.log(`  AUTOFIX running...`);
        // The pipeline already runs autofix if score < 75
      }
      
      console.log(`  ✓ ${template.name} generated\n`);
    } catch (err) {
      console.error(`  ✗ ${template.name} failed: ${err.message}\n`);
    }
  }
  
  console.log('=== Landing page generation complete ===');
}

// Run generation
generateLandingTemplates().then(() => {
  console.log('Done.');
  process.exit(0);
}).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});