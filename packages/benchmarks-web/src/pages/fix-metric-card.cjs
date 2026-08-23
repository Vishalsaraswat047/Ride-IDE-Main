const fs = require('fs');
const content = fs.readFileSync('BenchmarksPage.tsx', 'utf8');
const lines = content.split('\n');

// Rewrite the entire MetricCard function correctly
const newMetricCard = `function MetricCard({ title, value, icon, trend, trendUp, status }: { title: string; value: string; icon: React.ReactNode; trend?: string; trendUp?: boolean; status: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
          {trend && (
            <div className="flex items-center gap-1 mt-2">
              <span className={trendUp ? "text-green-600" : "text-red-600"}>{trend}</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-purple-100">
          {icon}
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <span className={\`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium \${getStatusColor(status)}\`}>
          {status}
          </span>
        </div>
      </div>
    </div>
  );
}`;

let newLines = [];
let skipMode = false;
let braceCount = 0;
let inMetricCard = false;
let skipMode2 = false;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  
  // Detect start of MetricCard function
  if (line.includes('function MetricCard') && !lines.slice(0, i).some(l => l.includes('function MetricCard'))) {
    // First MetricCard - keep it
    newLines.push(line);
    continue;
  }
  
  // Detect second MetricCard function
  if (line.includes('function MetricCard') && lines.slice(0, i).filter(l => l.includes('function MetricCard')).length >= 1) {
    // This is the second MetricCard - replace it entirely
    console.log('Replacing second MetricCard at line', i+1);
    newLines.push(newMetricCard);
    
    // Skip until the end of the function
    let braceCount = 0;
    let j = i;
    while (j < lines.length) {
      if (lines[j].includes('{')) braceCount += (lines[j].match(/{/g) || []).length;
      if (lines[j].includes('}')) braceCount -= (lines[j].match(/}/g) || []).length;
      if (braceCount <= 0 && j > i) {
        j++;
        break;
      }
      j++;
    }
    i = j - 1;
    continue;
  }
  
  newLines.push(line);
}

const result = newLines.join('\n');
fs.writeFileSync('BenchmarksPage.tsx', newLines.join('\n'), 'utf8');
console.log('Fixed BenchmarksPage.tsx');