import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "backend", "data");
console.log("__dirname:", __dirname);
console.log("DATA_DIR:", DATA_DIR);
console.log("Expected:", "C:\\Users\\Visha\\ride\\apps\\backend\\data");