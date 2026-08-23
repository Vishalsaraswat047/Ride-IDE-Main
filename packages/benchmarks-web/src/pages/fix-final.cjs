const fs = require('fs');
let content = fs.readFileSync('BenchmarksPage.tsx', 'utf8');

// Fix all occurrences of the pattern
const pattern = '<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</div>';
const replacement = '<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</span>';

// Fix all occurrences of the pattern
let fixed = content;
let count = 0;
while (fixed.includes('<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</div>')) {
  fixed = fixed.replace('<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</div>', '<span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</span>');
  count++;
}

console.log('Fixed', count, 'occurrences of span tag');

// Now remove duplicate MetricCard function
const lines = fixed.split('\n');
let newLines = [];
let skipMode = false;
let braceCount = 0;
let inSecondMetricCard = false;
let secondFunctionStarted = false;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  
  // Check if this is the second MetricCard function definition
  if (line.includes('function MetricCard') && lines.slice(0, i).filter(l => l.includes('function MetricCard')).length === 1) {
    // This is the second MetricCard function - skip it entirely
    console.log('Found second MetricCard at line', i+1);
    let braceCount = 0;
    let j = i;
    while (j < lines.length && (braceCount > 0 || j === i)) {
      if (lines[j].includes('{')) braceCount += (lines[j].match(/{/g) || []).length;
      if (lines[j].includes('}')) braceCount -= (lines[j].match(/}/g) || []).length;
      if (braceCount <= 0 && j > i) {
        j++; // Include the closing brace
        break;
      }
      j++;
    }
    i = j - 1; // Skip to end of function
    console.log('Skipped to line', i+1);
    continue;
  }
  
  newLines.push(line);
  
  // Detect start of second MetricCard function
  if (line.includes('function MetricCard') && lines.slice(0, i).filter(l => l.includes('function MetricCard')).length === 1) {
    // We'll skip this in the next iteration
  }
}

const result = newLines.join('\n');
console.log('Fixed duplicate functions');
require('fs').writeFileSync('BenchmarksPage.tsx', newLines.join('\n'), 'utf8');
console.log('Fixed');