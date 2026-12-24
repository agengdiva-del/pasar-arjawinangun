export type DataAdapterMode = "local-mock" | "firebase-client";

export const FIREBASE_COLLECTIONS = {
  users: "users",
  shops: "shops",
  products: "products",
  services: "services",
  orders: "orders",
  deliveries: "deliveries",
  bookings: "bookings",
  feedbacks: "feedbacks",
  loyalty: "loyalty",
  conversations: "conversations",
  notifications: "notifications",
} as const;

export async function getDataAdapterReport() {
  return {
    mode: "local-mock" as DataAdapterMode,
    appRole: "katalog_jualbeli_dan_jasa_cod",
    provider: "firebase-client-sdk",
    firebaseConfiguredOnFrontend: true,
    collections: FIREBASE_COLLECTIONS,
  };
}
