import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

const db = new DatabaseSync("C:\\Users\\Visha\\ride\\apps\\backend\\data\\ride.db");

console.log("Tables:", db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(t => t.name));

const admins = db.prepare("SELECT * FROM admins LIMIT 5").all();
console.log("Admins:", admins);