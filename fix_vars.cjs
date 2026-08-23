const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', 'utf8');
// Remove Var declarations - electron-builder defines them
content = content.replace(/Var ModelsDir\n/g, '');
content = content.replace(/Var RideModelsDir\n/g, '');
content = content.replace(/Var SkipModels\n/g, '');
content = content.replace(/\$RideModelsDir/g, '$ModelsDir');
content = content.replace(/\$ModelsDir/g, '$ModelsDir');
fs.writeFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', content);
console.log('Removed Var declarations');