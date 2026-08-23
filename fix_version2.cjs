const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', 'utf8');
content = content.replace(/\$VERSION/g, '0.3.0');
fs.writeFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', content);
console.log('Fixed VERSION references');