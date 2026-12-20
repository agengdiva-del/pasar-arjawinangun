export const SHOP_TYPES = [
  "UMKM Lokal",
  "Elektronik",
  "Kuliner",
  "Fashion",
  "Jastip",
] as const;

export type ShopType = (typeof SHOP_TYPES)[number];

export const ROLE_OPTIONS = [
  {
    value: "buyer",
    label: "Pembeli",
    desc: "Belanja produk, pesan jasa, dan jastip COD langsung.",
    path: "/profile",
  },
  {
    value: "seller",
    label: "Pedagang",
    desc: "Buka toko gratis, kelola produk & Flash Sale.",
    path: "/toko-saya",
  },
  {
    value: "courier",
    label: "Kurir Lokal",
    desc: "Terima tugas antar pesanan & jastip warga.",
    path: "/kurir",
  },
  {
    value: "provider",
    label: "Penyedia Jasa",
    desc: "Kelola pesanan servis, listrik, AC, dan jasa.",
    path: "/jasa-saya",
  },
] as const;

export type SelfRegisterRole = (typeof ROLE_OPTIONS)[number]["value"];

export function getRoleLabel(role?: string): string {
  switch (role) {
    case "admin":
      return "Admin Pasar";
    case "seller":
      return "Pedagang";
    case "courier":
      return "Kurir Lokal";
    case "provider":
      return "Penyedia Jasa";
    case "buyer":
    default:
      return "Pembeli";
  }
}

export function getRoleDashboardPath(user?: {
  isAdmin?: boolean;
  role?: string;
  roles?: string[];
  hasShop?: boolean;
} | null): string {
  if (!user) return "/login";
  if (user.isAdmin || user.role === "admin") return "/adminpanel";
  if (user.role === "courier") return "/kurir";
  if (user.role === "provider") return "/jasa-saya";
  if (user.role === "seller" || user.hasShop) return "/toko-saya";
  const roles = Array.isArray(user.roles) ? user.roles : [];
  if (roles.includes("courier")) return "/kurir";
  if (roles.includes("provider")) return "/jasa-saya";
  if (roles.includes("seller")) return "/toko-saya";
  return "/profile";
}

export function getShopTypeColor(shopType?: string): string {
  switch (shopType) {
    case "Elektronik":
      return "blue";
    case "Kuliner":
      return "volcano";
    case "Fashion":
      return "purple";
    case "Jastip":
      return "gold";
    case "UMKM Lokal":
    default:
      return "magenta";
  }
}
