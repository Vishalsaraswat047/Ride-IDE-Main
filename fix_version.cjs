const fs = require('fs');
let content = fs.readFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', 'utf8');
content = content.replace(/\$\{PRODUCT_VERSION\}/g, '$VERSION');
fs.writeFileSync('C:\\Users\\Visha\\ride\\apps\\desktop\\resources\\installer.nsi', content);
console.log('Fixed all PRODUCT_VERSION references');