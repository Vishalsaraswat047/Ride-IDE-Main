export function cn(...classes: string[]) { return classes.filter(c => c && c !== "").join(" "); }
export function formatCurrency(amount: number) { return "$" + amount.toFixed(2); }