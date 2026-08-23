import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";

const backendDb = new DatabaseSync("C:\\Users\\Visha\\ride\\apps\\backend\\data\\ride.db");
const masterDb = new DatabaseSync("C:\\Users\\Visha\\ride\\apps\\master-panel\\data\\ride.db");

console.log("=== BACKEND DATABASE ===");
const backendUsers = backendDb.prepare("SELECT id, email, display_name, role, created_at FROM users ORDER BY created_at DESC LIMIT 10").all();
console.log("Users:", backendUsers);
const backendOrders = backendDb.prepare("SELECT COUNT(*) as c FROM orders").get();
console.log("Orders count:", backendOrders);

console.log("\n=== MASTER PANEL DATABASE ===");
const masterUsers = masterDb.prepare("SELECT id, email, display_name, role, created_at FROM users ORDER BY created_at DESC LIMIT 10").all();
console.log("Users:", masterUsers);
const masterOrders = masterDb.prepare("SELECT COUNT(*) as c FROM orders").get();
console.log("Orders count:", masterOrders);

console.log("\n=== COMPARISON ===");
console.log("Backend users:", backendUsers.length);
console.log("Master users:", masterUsers.length);