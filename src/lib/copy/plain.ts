export const PLAIN = {
  moneyIn: "Money in",
  moneyOut: "Money out",
  kept: "What you kept",
  stock: "My stock",
  productCode: "Product code",
  deliver: "Deliver",
  business: "My business",
  waitingOk: "Waiting for your OK",
  history: "History",
  customers: "Customers",
  orders: "Orders",
  talk: "Talk to XiAV",
  shop: "My shop",
  plans: "Plans",
  today: "Today",
} as const;

export const NAV_ITEMS = [
  { id: "sell", label: "Sell", shortLabel: "Sell", href: "/dashboard/storefront#sell", color: "#1E6BFF" },
  { id: "money", label: "Money", shortLabel: "Money", href: "/dashboard/money", color: "#22D3EE" },
  { id: "payments", label: "Payments", shortLabel: "Payments", href: "/dashboard/payments", color: "#22D3EE" },
  { id: "inventory", label: "My stock", shortLabel: "Stock", href: "/dashboard/inventory", color: "#1E6BFF" },
  { id: "orders", label: "Orders", shortLabel: "Orders", href: "/dashboard/orders", color: "#3B82F6" },
  { id: "customers", label: "Customers", shortLabel: "Customers", href: "/dashboard/customers", color: "#2563EB" },
  { id: "riders", label: "Riders", shortLabel: "Riders", href: "/dashboard/riders", color: "#22D3EE" },
  { id: "suppliers", label: "My suppliers", shortLabel: "Suppliers", href: "/dashboard/suppliers", color: "#7C5CFF" },
  { id: "supplies", label: "Supplies", shortLabel: "Supplies", href: "/dashboard/supplies", color: "#6366F1" },
  { id: "approvals", label: "Waiting for your OK", shortLabel: "Needs OK", href: "/dashboard/approvals", color: "#1E6BFF" },
  { id: "storefront", label: "My shop", shortLabel: "My shop", href: "/dashboard/storefront", color: "#22D3EE" },
  { id: "plans", label: "Plans", shortLabel: "Plans", href: "/dashboard/plans", color: "#7C5CFF" },
  { id: "ai-team", label: "Talk to XiAV", shortLabel: "Talk", href: "/dashboard/ai-team", color: "#1E6BFF" },
] as const;

export const SIDEBAR_ITEMS = [
  { id: "home", label: "Home", href: "/dashboard" },
  { id: "today", label: "Today", href: "/dashboard/today" },
  ...NAV_ITEMS.map((item) => ({ id: item.id, label: item.shortLabel, href: item.href })),
] as const;

export type NavItemId = (typeof NAV_ITEMS)[number]["id"];

export function navItemById(id: string) {
  if (id === "today" || id === "overview") {
    return { id: "today", label: "Today", shortLabel: "Today", href: "/dashboard/today", color: "#1E6BFF" };
  }
  if (id === "storefront") {
    return NAV_ITEMS.find((item) => item.id === "storefront") ?? null;
  }
  return NAV_ITEMS.find((item) => item.id === id) ?? null;
}

export function greetingForHour(hour: number, labels?: { morning: string; afternoon: string; evening: string }): string {
  if (hour < 12) return labels?.morning ?? "Good morning";
  if (hour < 17) return labels?.afternoon ?? "Good afternoon";
  return labels?.evening ?? "Good evening";
}

export function firstNameFrom(displayName: string, fallback = "there"): string {
  const first = displayName.trim().split(/\s+/)[0];
  if (!first) return fallback;
  const generic = ["shop", "business", "store", "duka", "dduuka"];
  if (generic.includes(first.toLowerCase())) return fallback;
  return first;
}
