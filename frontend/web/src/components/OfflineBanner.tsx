import { FC, useEffect, useState } from "react";
import { WifiOutlined } from "@ant-design/icons";

export const OfflineBanner: FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      style={{
        position: "fixed",
        bottom: 66,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1200,
        background: "#b45309",
        color: "#fff",
        padding: "6px 14px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
      }}
    >
      <WifiOutlined />
      <span>Anda sedang offline — menampilkan data tersimpan.</span>
    </div>
  );
};
