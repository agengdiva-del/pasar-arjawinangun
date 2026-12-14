export const formatRupiah = (amount: number | undefined | null): string => {
  const num = Number(amount || 0);
  return `Rp ${num.toLocaleString("id-ID")}`;
};

export const getFallbackImage = (category?: string): string => {
  const cat = (category || "").toLowerCase();
  if (cat.includes("fashion") || cat.includes("batik")) {
    return "/images/prod_batik_cirebon_1796358988806.jpg";
  }
  if (cat.includes("kuliner") || cat.includes("makanan")) {
    return "/images/prod_kuliner_cirebon_1796358989462.jpg";
  }
  if (cat.includes("elektronik") || cat.includes("audio")) {
    return "/images/prod_home_audio_1796358988901.jpg";
  }
  return "/images/prod_sneakers_orange_1796358988055.jpg";
};
