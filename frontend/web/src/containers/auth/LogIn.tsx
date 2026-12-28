// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, message } from "antd";
import {
  GoogleOutlined,
  LockOutlined,
  LoginOutlined,
  UserOutlined,
} from "@ant-design/icons";

// Redux
import {
  clearAuthError,
  clearUserProfile,
  getUserProfileRequest,
  loginAuthSuccess,
} from "../../store/actions/actions";

// Services & Utils
import * as API from "../../services/api";
import { shouldSkipBackendCalls } from "../../config/app";
import {
  getCustomError,
  isBackendUnavailableError,
} from "../../utils/api-helper";

// Custom Hooks
import { useAuth } from "../../hooks";
import { useFirebase } from "../../components/FirebaseProvider";
import { getRoleDashboardPath } from "../../utils/roles";

type submitProps = {
  email: string;
  password: string;
};

const DEMO_ACCOUNTS = [
  { label: "Pembeli", email: "pembeli@pasar.id", desc: "Belanja & Jastip" },
  { label: "Pedagang", email: "pedagang@pasar.id", desc: "Toko & Produk" },
  { label: "Kurir Lokal", email: "kurir@pasar.id", desc: "Antar & Jastip" },
  { label: "Penyedia Jasa", email: "jasa@pasar.id", desc: "Booking Jasa" },
  { label: "Admin Pasar", email: "admin@admin.com", desc: "Verifikasi Mall" },
];

export const LogIn: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [form] = Form.useForm();
  const [formError, setFormError] = useState<string | null>(null);

  const { authState } = useAuth();
  const firebase = useFirebase();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const { errors, auth, isLoading } = authState;

  useEffect(() => {
    if (errors.results) {
      setFormError(errors.results.message);
      message.error(errors.results.message);
      dispatch(clearAuthError());
    }
  }, [dispatch, errors.results]);

  useEffect(() => {
    if (auth) {
      message.success(
        auth.name ? `Selamat datang kembali, ${auth.name}!` : "Berhasil masuk!"
      );
      history.push(getRoleDashboardPath(auth));
    }
  }, [history, auth]);

  const executeLogin = async (emailRaw: string, password: string) => {
    const cleanEmail = emailRaw.trim().toLowerCase();
    const isDemoEmail = DEMO_ACCOUNTS.some((acc) => acc.email === cleanEmail);
    setFormError(null);
    setSubmitLoading(true);
    try {
      const tryBackendLogin = async () => {
        const res: any = await API.loginUser({ email: cleanEmail, password });
        const data = res?.data;
        if (
          res?.status !== 200 ||
          !data ||
          typeof data !== "object" ||
          !("token" in data)
        ) {
          throw new Error(
            data?.message || data?.error || "Gagal masuk ke akun Anda."
          );
        }
        dispatch(clearUserProfile());
        dispatch(loginAuthSuccess(data));
        dispatch(getUserProfileRequest());
      };

      // Mode APK standalone tanpa endpoint backend
      if (shouldSkipBackendCalls()) {
        if (!firebase.configured) {
          throw new Error(
            "Konfigurasi Firebase belum tersedia dan URL backend APK belum diatur."
          );
        }
        await firebase.signInWithEmail(cleanEmail, password);
        return;
      }

      // Akun demo lokal langsung memakai backend
      if (isDemoEmail) {
        try {
          await tryBackendLogin();
          return;
        } catch (demoErr: any) {
          if (firebase.configured && isBackendUnavailableError(demoErr)) {
            await firebase.signInWithEmail(cleanEmail, password);
            return;
          }
          throw demoErr;
        }
      }

      // Email reguler: utamakan Firebase Auth agar akun yang didaftarkan via Firebase bisa langsung masuk
      if (firebase.configured && cleanEmail.includes("@")) {
        try {
          await firebase.signInWithEmail(cleanEmail, password);
          return;
        } catch (firebaseErr: any) {
          // Fallback ke backend lokal untuk akun lama yang tersimpan di backend sebelum migrasi Firebase
          try {
            await tryBackendLogin();
            return;
          } catch {
            throw firebaseErr;
          }
        }
      }

      // Login nomor HP atau saat Firebase belum dikonfigurasi
      await tryBackendLogin();
    } catch (err: any) {
      const msg = getCustomError(err).message;
      setFormError(msg);
      message.error(msg);
    } finally {
      setSubmitLoading(false);
    }
  };

  const onFinish = ({ email, password }: submitProps) => {
    executeLogin(email, password);
  };

  const loginDemo = (email: string) => {
    form.setFieldsValue({ email, password: "123456" });
    executeLogin(email, "123456");
  };

  const handleGoogleLogin = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      const user = await firebase.signInWithGoogle();
      if (user === null) {
        message.info("Mengalihkan ke halaman login Google...");
      }
    } catch (err: any) {
      const msg = err?.message || "Gagal masuk dengan akun Google.";
      setFormError(msg);
      message.error(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="form">
        <Form form={form} name="normal_login" onFinish={onFinish}>
          <h2>
            <span>Masuk Pasar Arjawinangun</span>
            <LoginOutlined style={{ color: "#e91e63" }} />
          </h2>
          {formError ? (
            <Alert
              type="error"
              message={formError}
              showIcon
              closable
              onClose={() => setFormError(null)}
              style={{ marginBottom: 14 }}
            />
          ) : null}
          {firebase.configured && (
            <>
              <Button
                type="primary"
                size="large"
                block
                loading={googleLoading}
                onClick={handleGoogleLogin}
                style={{
                  background: "#e91e63",
                  borderColor: "#e91e63",
                  marginBottom: 12,
                }}
              >
                <GoogleOutlined />
                Masuk dengan Google (Firebase)
              </Button>
              <Divider style={{ margin: "8px 0 16px", fontSize: 12, color: "#888" }}>
                {firebase.isNativeApk && !firebase.apiConfigured
                  ? "atau masuk dengan email Firebase"
                  : "atau masuk manual / demo lokal"}
              </Divider>
            </>
          )}
          <Form.Item
            name="email"
            rules={[{ required: true, message: "Masukkan email atau nomor HP!" }]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Email atau No. HP (contoh: 0812...)"
              autoComplete="username"
            />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[{ required: true, message: "Masukkan kata sandi Anda!" }]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="Kata Sandi"
              autoComplete="current-password"
            />
          </Form.Item>
          <Form.Item>
            <Button
              type="primary"
              size="large"
              htmlType="submit"
              loading={isLoading || submitLoading}
              block
            >
              <LoginOutlined />
              Masuk
            </Button>
          </Form.Item>
        </Form>

        {(!firebase.isNativeApk || firebase.apiConfigured) && (
          <div className="demo-credentials-note">
            <div style={{ fontWeight: 700, color: "#c2185b", marginBottom: 8 }}>
              Demo Cepat 5 Peran (Klik langsung masuk · Sandi: 123456):
            </div>
            <div className="demo-role-grid">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  className="demo-role-btn"
                  disabled={isLoading || submitLoading}
                  onClick={() => loginDemo(acc.email)}
                >
                  <strong>{acc.label}</strong>
                  <span>{acc.desc}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="option">
        <Divider />
        <Link to="/register">
          <Button type="link">
            Belum punya akun? Daftar di Pasar Arjawinangun
          </Button>
        </Link>
      </div>
    </div>
  );
};
