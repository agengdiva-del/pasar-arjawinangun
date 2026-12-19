import {
  bootstrapSupabaseSchemaIfPgConfigured,
  getSupabaseStatus,
  isPgConfigured,
  isSupabaseConfigured,
} from "./supabase";

export const connectDB = async () => {
  if (isSupabaseConfigured()) {
    const status = getSupabaseStatus();
    console.log(
      ` ⚡ Supabase ready (${status.url})${
        status.serviceRole ? " [service role]" : " [publishable + local fallback]"
      }`.cyan
    );
    if (isPgConfigured()) {
      await bootstrapSupabaseSchemaIfPgConfigured();
    }
    return;
  }

  console.warn(
    " ⚠️  Supabase env belum lengkap — menggunakan penyimpanan lokal (.data/store.json)"
      .yellow
  );
};
