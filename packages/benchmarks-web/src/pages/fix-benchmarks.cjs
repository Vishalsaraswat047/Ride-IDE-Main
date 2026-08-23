const fs = require('fs');
const content = fs.readFileSync('BenchmarksPage.tsx', 'utf8');
const fixed = content.replace(
  '<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</div>',
  '<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</span>'
);
fs.writeFileSync('BenchmarksPage.tsx', content, 'utf8');
console.log('Fixed');