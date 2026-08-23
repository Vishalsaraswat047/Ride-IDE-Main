const fs = require('fs');
const content = fs.readFileSync('BenchmarksPage.tsx', 'utf8');
const pattern = '<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</div>';
const replacement = '<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</span>';
const fixed = content.split(pattern).join(replacement);
const count = (content.match(/<span className=\{trendUp \? "text-green-600" : "text-red-600"\}>\{trend\}<\/div>/g) || []).length;
console.log('Found:', count, 'occurrences');
if (count > 0) {
  const newContent = content.split(pattern).join(replacement);
  fs.writeFileSync('BenchmarksPage.tsx', fixed, 'utf8');
  console.log('Fixed', count, 'occurrences');
}