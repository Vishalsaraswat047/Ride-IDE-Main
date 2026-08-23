import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, "..", "..", "..", "backend", "data");
console.log("__dirname:", __dirname);
console.log("DATA_DIR:", join(__dirname, "..", "..", "..", "backend", "data"));
console.log("Expected backend data dir:", "C:\\Users\\Visha\\ride\\apps\\backend\\data");