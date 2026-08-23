const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', 'utf8');
content = content.replace(/Var ModelsDir/g, 'Var RideModelsDir');
content = content.replace(/\$ModelsDir/g, '$RideModelsDir');
fs.writeFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', content);
console.log('Fixed ModelsDir references');