import { Button, Input, Modal, message } from "antd";
import {
  CopyOutlined,
  ShareAltOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";

export function buildSafeWhatsAppUrl(phoneRaw?: string, text?: string): string | null {
  const digits = String(phoneRaw || "").replace(/\D/g, "");
  if (!digits) return null;
  let normalized = digits;
  if (digits.startsWith("0")) normalized = `62${digits.slice(1)}`;
  else if (digits.startsWith("8")) normalized = `62${digits}`;
  if (normalized.length < 8 || normalized.length > 15) return null;
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${normalized}${query}`;
}

export function getShareAppUrl(): string {
  if (typeof window === "undefined") return "";
  return window.location.origin;
}

export function getShareAppText(): string {
  const url = getShareAppUrl();
  return `Yuk belanja & cari jasa lokal di Pasar Arjawinangun! Katalog jual-beli & layanan warga dengan transaksi COD langsung.\n${url}`;
}

export async function shareAppToFriends(): Promise<void> {
  const url = getShareAppUrl();
  const title = "Pasar Arjawinangun — Katalog Jual-Beli & Jasa Lokal";
  const text =
    "Yuk belanja kebutuhan harian & cari layanan jasa lokal di Pasar Arjawinangun! Transaksi COD langsung antar warga.";

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      message.success("Terima kasih telah membagikan Pasar Arjawinangun!");
      return;
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    }
  }

  const fullMessage = `${text}\n${url}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;

  Modal.info({
    title: (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <ShareAltOutlined style={{ color: "#e91e63" }} />
        Bagikan Pasar Arjawinangun ke Teman
      </span>
    ),
    icon: null,
    width: 420,
    okText: "Tutup",
    content: (
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
        <p style={{ margin: 0, fontSize: 13, color: "#555" }}>
          Ajak keluarga, tetangga, dan teman mengenal katalog jual-beli &amp; jasa lokal Pasar Arjawinangun.
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <Input value={url} readOnly />
          <Button
            icon={<CopyOutlined />}
            onClick={() => {
              navigator.clipboard?.writeText(fullMessage).catch(() => {});
              message.success("Tautan aplikasi berhasil disalin!");
            }}
          >
            Salin
          </Button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a href={waHref} target="_blank" rel="noopener noreferrer" style={{ flex: 1 }}>
            <Button
              block
              style={{
                background: "#25D366",
                borderColor: "#25D366",
                color: "#fff",
                fontWeight: 600,
              }}
              icon={<WhatsAppOutlined />}
            >
              WhatsApp
            </Button>
          </a>
          <a href={tgHref} target="_blank" rel="noopener noreferrer" style={{ flex: 1 }}>
            <Button block style={{ fontWeight: 600 }}>
              Telegram
            </Button>
          </a>
          <a href={fbHref} target="_blank" rel="noopener noreferrer" style={{ flex: 1 }}>
            <Button block style={{ fontWeight: 600 }}>
              Facebook
            </Button>
          </a>
        </div>
      </div>
    ),
  });
}
