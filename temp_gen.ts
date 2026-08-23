import { generateTemplate } from './apps/desktop/src/main/services/templates/engine/pipeline';
import { getBuiltinTemplate } from './apps/desktop/src/main/services/templates/catalog';

const templateId = 'agency';
const tpl = getBuiltinTemplate(templateId);
console.log('Template found:', tpl ? tpl.name : 'not found');
console.log('Archetype:', tpl?.archetype);