import { hashSync, compare } from "bcryptjs";
import { products as seedProducts } from "../data/products";
import { users as seedUsers } from "../data/users";
import { ShopTier } from "../@types/Product";

export interface MockReview {
  _id: string;
  user: string;
  name: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface MockProduct {
  _id: string;
  user: string;
  name: string;
  image: string;
  brand: string;
  category: string;
  type: string;
  description: string;
  specs: Record<string, string>;
  rating: number;
  reviews: MockReview[];
  numReviews: number;
  price: number;
  count: number;
  soldCount: number;
  shopName: string;
  shopTier: ShopTier;
  chatResponseRate: number;
  chatResponseMinutes: number;
  isPromoted: boolean;
  impressions: number;
  clicks: number;
  ordersCount: number;
  createdAt: string;
}

export interface MockUser {
  _id: string;
  name: string;
  email: string;
  password: string;
  isAdmin: boolean;
  createdAt: string;
}

export interface MockOrder {
  _id: string;
  user: string | { _id: string; id?: string; name: string; email?: string };
  orderItems: any[];
  totalItems: number;
  shippingAddress: {
    address: string;
    city: string;
    pincode: string;
    state: string;
  };
  paymentMethod: string;
  itemsPrice: number;
  taxPrice: number;
  shippingPrice: number;
  totalPrice: number;
  isPaid: boolean;
  paidOn?: Date;
  isDelivered: boolean;
  deliveredOn?: Date;
  createdAt: string;
}

let idCounter = 100;
export const nextId = (prefix = "62000000000000000000") => {
  idCounter += 1;
  return `${prefix}${String(idCounter).padStart(4, "0")}`;
};

export const mockUsers: MockUser[] = seedUsers.map((u, idx) => ({
  _id: `61000000000000000000${String(idx + 1).padStart(4, "0")}`,
  name: u.name,
  email: u.email,
  password: u.password,
  isAdmin: Boolean(u.isAdmin),
  createdAt: new Date(Date.now() - (idx + 2) * 86400000).toISOString(),
}));

const sampleReviewTemplates = [
  {
    name: "Dewi Lestari",
    rating: 5,
    comment:
      "Barang asli sesuai foto, pengemasan dari Pasar Arjawinangun super rapi dan cepat sampai!",
  },
  {
    name: "Ahmad Fauzi",
    rating: 5,
    comment:
      "Kualitas mantap harga bersahabat. Penjual ramah dan pengiriman ke Cirebon cuma sehari.",
  },
  {
    name: "Rina Kurniawan",
    rating: 4.5,
    comment:
      "Bahannya nyaman dipakai dan jahitan rapi. Pasti langganan lagi di toko ini.",
  },
  {
    name: "Putri Wulandari",
    rating: 5,
    comment:
      "Sudah order kedua kalinya, kualitas selalu konsisten dan dapat gratis ongkir!",
  },
];

export const mockProducts: MockProduct[] = seedProducts.map((p, idx) => {
  const reviewCount = Math.max(1, p.numReviews || 2);
  const seededReviews: MockReview[] = Array.from(
    { length: Math.min(reviewCount, sampleReviewTemplates.length) },
    (_, rIdx) => {
      const tpl =
        sampleReviewTemplates[(idx + rIdx) % sampleReviewTemplates.length];
      const reviewer = mockUsers[(idx + rIdx + 3) % mockUsers.length];
      return {
        _id: `63000000000000000000${String(idx * 10 + rIdx + 1).padStart(
          4,
          "0"
        )}`,
        user: reviewer._id,
        name: tpl.name,
        rating: tpl.rating,
        comment: tpl.comment,
        createdAt: new Date(Date.now() - (rIdx + 1) * 86400000 * 3).toISOString(),
      };
    }
  );

  const cleanSpecs: Record<string, string> = {};
  if (p.specs && typeof p.specs === "object") {
    for (const [k, v] of Object.entries(p.specs)) {
      if (typeof v === "string") {
        cleanSpecs[k] = v;
      }
    }
  }

  return {
    _id: `60000000000000000000${String(idx + 1).padStart(4, "0")}`,
    user: mockUsers[0]._id,
    name: p.name,
    image: p.image,
    brand: p.brand,
    category: p.category,
    type: p.type,
    description: p.description,
    specs: cleanSpecs,
    rating: p.rating,
    reviews: seededReviews,
    numReviews: seededReviews.length,
    price: p.price,
    count: p.count,
    soldCount: p.soldCount || 0,
    shopName: p.shopName || "Toko Pasar Arjawinangun",
    shopTier: p.shopTier || "Star",
    chatResponseRate: p.chatResponseRate ?? 95,
    chatResponseMinutes: p.chatResponseMinutes ?? 8,
    isPromoted: Boolean(p.isPromoted),
    impressions: p.impressions || 100,
    clicks: p.clicks || 10,
    ordersCount: p.ordersCount || 2,
    createdAt: new Date(Date.now() - (idx + 1) * 86400000).toISOString(),
  };
});

export const mockOrders: MockOrder[] = [
  {
    _id: "640000000000000000000001",
    user: mockUsers[3]._id,
    orderItems: [
      {
        id: mockProducts[5]._id,
        name: mockProducts[5].name,
        image: mockProducts[5].image,
        price: mockProducts[5].price,
        qty: 1,
        count: mockProducts[5].count,
      },
      {
        id: mockProducts[10]._id,
        name: mockProducts[10].name,
        image: mockProducts[10].image,
        price: mockProducts[10].price,
        qty: 1,
        count: mockProducts[10].count,
      },
    ],
    totalItems: 2,
    shippingAddress: {
      address: "Jl. Pahlawan No. 18, Tegalgubug",
      city: "Arjawinangun, Kab. Cirebon",
      pincode: "45162",
      state: "Jawa Barat",
    },
    paymentMethod: "ShopeePay / QRIS",
    itemsPrice: mockProducts[5].price + mockProducts[10].price,
    taxPrice: 0,
    shippingPrice: 0,
    totalPrice: mockProducts[5].price + mockProducts[10].price,
    isPaid: true,
    paidOn: new Date(Date.now() - 86400000 * 2),
    isDelivered: true,
    deliveredOn: new Date(Date.now() - 86400000),
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    _id: "640000000000000000000002",
    user: mockUsers[0]._id,
    orderItems: [
      {
        id: mockProducts[0]._id,
        name: mockProducts[0].name,
        image: mockProducts[0].image,
        price: mockProducts[0].price,
        qty: 1,
        count: mockProducts[0].count,
      },
    ],
    totalItems: 1,
    shippingAddress: {
      address: "Kompleks Pasar Baru Blok A No. 5",
      city: "Arjawinangun, Kab. Cirebon",
      pincode: "45162",
      state: "Jawa Barat",
    },
    paymentMethod: "COD (Bayar di Tempat)",
    itemsPrice: mockProducts[0].price,
    taxPrice: 0,
    shippingPrice: 0,
    totalPrice: mockProducts[0].price,
    isPaid: false,
    isDelivered: false,
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    _id: "640000000000000000000003",
    user: mockUsers[4]._id,
    orderItems: [
      {
        id: mockProducts[14]._id,
        name: mockProducts[14].name,
        image: mockProducts[14].image,
        price: mockProducts[14].price,
        qty: 2,
        count: mockProducts[14].count,
      },
    ],
    totalItems: 2,
    shippingAddress: {
      address: "Jl. Raya Jungjang No. 42",
      city: "Arjawinangun, Kab. Cirebon",
      pincode: "45162",
      state: "Jawa Barat",
    },
    paymentMethod: "Transfer Bank / VA",
    itemsPrice: mockProducts[14].price * 2,
    taxPrice: 0,
    shippingPrice: 0,
    totalPrice: mockProducts[14].price * 2,
    isPaid: true,
    paidOn: new Date(Date.now() - 86400000),
    isDelivered: false,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

export const matchMockPassword = async (entered: string, hashed: string) => {
  return compare(entered, hashed);
};

export const hashMockPassword = (password: string) => {
  return hashSync(password, 10);
};
