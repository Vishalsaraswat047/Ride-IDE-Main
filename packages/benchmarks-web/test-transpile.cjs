const ts = require('typescript');
const fs = require('fs');

const testCode = `
import React from 'react';

function MetricCard({ title, value, icon, trend, trendUp, status }: { title: string; value: string; icon: React.ReactNode; trend?: string; trendUp?: boolean; status: string }) {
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
}

function getStatusColor(status) {
  switch (status) {
    case 'completed': return 'bg-green-100 text-green-800';
    case 'running': return 'bg-blue-100 text-blue-800';
    case 'failed': return 'bg-red-100 text-red-800';
    case 'cancelled': return 'bg-gray-100 text-gray-800';
    default: return 'bg-gray-100 text-gray-800';
  }
}

export function BenchmarksPage() {
  return <div>Test</div>;
}
`;

const result = ts.transpileModule(testCode, {
  compilerOptions: { jsx: 'react-jsx', target: 99, module: 99, strict: true, isolatedModules: true }
});
console.log('Diagnostics:', result.diagnostics);