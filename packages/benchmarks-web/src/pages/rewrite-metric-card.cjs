const fs = require('fs');
const content = fs.readFileSync('BenchmarksPage.tsx', 'utf8');

// Find the MetricCard function
const startIdx = content.indexOf('function MetricCard({ title, value, icon, trend, trendUp, status }');
const endIdx = content.indexOf('function StatCard', 940);

if (startIdx === -1 || endIdx === -1) {
  console.log('Could not find function boundaries');
  process.exit(1);
}

const before = content.substring(0, startIdx);
const after = content.substring(endIdx);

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

const newContent = content.substring(0, content.indexOf('function MetricCard({ title, value, icon, trend, trendUp, status }')) + newMetricCard + '\n' + content.substring(content.indexOf('function StatCard'));

fs.writeFileSync('BenchmarksPage.tsx', newContent, 'utf8');
console.log('Rewrote MetricCard function');