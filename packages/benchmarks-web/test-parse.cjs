const ts = require('typescript');
const fs = require('fs');

const code = `
import React from 'react';

function Test() {
  return (
    <div>
      <span>Test</span>
    </div>
  );
}

export function TestComponent() {
  return <div>Test</div>;
}
`;

const sourceFile = ts.createSourceFile('test.tsx', code, ts.ScriptTarget.Latest, true);
console.log('Parse diagnostics:', sourceFile.parseDiagnostics.map(d => d.messageText).join('\n'));
console.log('Script kind:', sourceFile.scriptKind);