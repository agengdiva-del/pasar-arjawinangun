import { FC, useCallback, useEffect, useState } from "react";

const SPLASH_SESSION_KEY = "pa_splash_shown_v1";

export const SplashScreen: FC = () => {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [fading, setFading] = useState<boolean>(false);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setFading(true);
    window.setTimeout(() => {
      setVisible(false);
    }, 420);
  }, []);

  useEffect(() => {
    if (!visible) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = prefersReduced ? 600 : 1850;
    const timer = window.setTimeout(dismiss, delay);
    return () => window.clearTimeout(timer);
  }, [visible, dismiss]);

  if (!visible) return null;

  return (
    <div
      className={`pa-splash ${fading ? "pa-splash-fade" : ""}`}
      role="status"
      aria-label="Memuat Pasar Arjawinangun"
      onClick={dismiss}
    >
      <div className="pa-splash-bg" aria-hidden="true">
        <img
          src="/images/splash-bg.jpg"
          alt=""
          className="pa-splash-bg-img"
        />
      </div>
      <div className="pa-splash-content">
        <div className="pa-splash-halo">
          <img
            src="/icons/icon-192.png"
            alt="Ikon Pasar Arjawinangun"
            className="pa-splash-icon"
          />
        </div>
        <h1 className="pa-splash-title">Pasar Arjawinangun</h1>
        <p className="pa-splash-tagline">
          Pasar Dekat, Belanja Mudah, Warga Sejahtera.
        </p>
        <div className="pa-splash-progress" aria-hidden="true">
          <span className="pa-splash-progress-bar" />
        </div>
      </div>
      <button
        type="button"
        className="pa-splash-skip"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
      >
        Lewati
      </button>
    </div>
  );
};
