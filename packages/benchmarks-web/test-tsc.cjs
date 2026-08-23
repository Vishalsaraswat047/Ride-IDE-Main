const ts = require('typescript');
const source = `
import React from 'react';

function Test() {
  return <div>Hello</div>;
}
`;

const result = ts.transpileModule(source, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: 99, module: 99 }
});
console.log(result.outputText);