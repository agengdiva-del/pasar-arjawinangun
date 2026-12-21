import { checkSupabaseHealth, getSupabaseStatus } from "./supabase";
import { getSupabaseServerStatus } from "./supabaseServer";

export type DataAdapterMode = "local-mock" | "supabase";

export const SUPABASE_MIGRATION_FILES = [
  "supabase/migrations/001_init_pasar_arjawinangun.sql",
  "supabase/migrations/002_pasar_arjawinangun_ecosystem.sql",
  "supabase/migrations/003_feedback_and_courier_flow.sql",
] as const;

export const SUPABASE_TABLE_MAPPING = {
  users: "public.users",
  roles: "public.roles",
  shops: "public.shops",
  products: "public.products",
  orders: "public.orders",
  couriers: "public.couriers",
  deliveries: "public.delivery_assignments",
  services: "public.services",
  serviceBookings: "public.service_bookings",
  conversations: "public.conversations",
  messages: "public.messages",
  feedbacks: "public.feedback_messages",
  disputes: "public.disputes",
  notifications: "public.notifications",
  vouchers: "public.vouchers",
  auditLogs: "public.audit_logs",
} as const;

/**
 * Unified adapter status so Pasar Arjawinangun runs cleanly on local JSON mock storage
 * today while remaining strictly schema-compatible for Supabase PostgreSQL activation.
 */
export async function getDataAdapterReport() {
  const envStatus = getSupabaseStatus();
  const health = await checkSupabaseHealth();
  const supabaseServer = getSupabaseServerStatus();
  const mode: DataAdapterMode = health.tablesReady ? "supabase" : "local-mock";

  return {
    mode,
    appRole: "katalog_jualbeli_dan_jasa_cod",
    supabase: health,
    supabaseServer,
    configured: envStatus.configured,
    migrations: SUPABASE_MIGRATION_FILES,
    tableMapping: SUPABASE_TABLE_MAPPING,
  };
}
