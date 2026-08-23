const { join, dirname } = require("node:path");
const { fileURLToPath } = require("node:url");

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DATA_DIR = join(__dirname, "..", "..", "backend", "data");
console.log("__dirname:", __dirname);
console.log("DATA_DIR:", DATA_DIR);
console.log("Expected:", "C:\\Users\\Visha\\ride\\apps\\backend\\data");