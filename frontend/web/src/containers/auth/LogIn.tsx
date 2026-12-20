// React
import { FC, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, message } from "antd";
import {
  CarOutlined,
  LockOutlined,
  LoginOutlined,
  ShopOutlined,
  ThunderboltOutlined,
  UserOutlined,
  VerifiedOutlined,
} from "@ant-design/icons";

// Redux
import { clearAuthError, loginAuthRequest } from "../../store/actions/actions";

// Custom Hooks
import { useAuth } from "../../hooks";

type submitProps = {
  email: string;
  password: string;
};

const DEMO_ACCOUNTS = [
  {
    key: "buyer",
    label: "Pembeli",
    desc: "Belanja, wishlist & poin",
    email: "pembeli@pasar.id",
    route: "/profile",
    icon: <UserOutlined />,
  },
  {
    key: "seller",
    label: "Pedagang",
    desc: "Toko, produk & pesanan",
    email: "pedagang@pasar.id",
    route: "/toko-saya",
    icon: <ShopOutlined />,
  },
  {
    key: "courier",
    label: "Kurir Lokal",
    desc: "Antar paket & ongkir",
    email: "kurir@pasar.id",
    route: "/kurir",
    icon: <CarOutlined />,
  },
  {
    key: "provider",
    label: "Penyedia Jasa",
    desc: "Booking layanan & jadwal",
    email: "jasa@pasar.id",
    route: "/jasa-saya",
    icon: <ThunderboltOutlined />,
  },
  {
    key: "admin",
    label: "Admin Pasar",
    desc: "Verifikasi & kelola pasar",
    email: "admin@admin.com",
    route: "/adminpanel",
    icon: <VerifiedOutlined />,
  },
];

function resolveRoleRoute(auth: any): string {
  const roles: string[] = Array.isArray(auth?.roles) ? auth.roles : [];
  if (auth?.isAdmin || roles.includes("admin")) return "/adminpanel";
  if (roles.includes("courier")) return "/kurir";
  if (roles.includes("provider")) return "/jasa-saya";
  if (roles.includes("seller") || auth?.hasShop) return "/toko-saya";
  return "/profile";
}

export const LogIn: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [form] = Form.useForm();
  const [formError, setFormError] = useState<string | null>(null);
  const [activeDemoKey, setActiveDemoKey] = useState<string | null>(null);
  const pendingRouteRef = useRef<string | null>(null);

  const { authState } = useAuth();
  const { errors, auth, isLoading } = authState;

  useEffect(() => {
    if (errors.results) {
      setFormError(errors.results.message);
      setActiveDemoKey(null);
      pendingRouteRef.current = null;
      message.error(errors.results.message);
      dispatch(clearAuthError());
    }
  }, [dispatch, errors.results]);

  useEffect(() => {
    if (auth) {
      const target = pendingRouteRef.current || resolveRoleRoute(auth);
      pendingRouteRef.current = null;
      setActiveDemoKey(null);
      message.success(
        auth.name ? `Selamat datang, ${auth.name}!` : "Berhasil masuk!"
      );
      history.push(target);
    }
  }, [history, auth]);

  const onFinish = ({ email, password }: submitProps) => {
    setFormError(null);
    pendingRouteRef.current = null;
    dispatch(
      loginAuthRequest({
        email: email.trim().toLowerCase(),
        password,
      })
    );
  };

  const loginAsDemo = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setFormError(null);
    setActiveDemoKey(acc.key);
    pendingRouteRef.current = acc.route;
    form.setFieldsValue({ email: acc.email, password: "123456" });
    dispatch(
      loginAuthRequest({
        email: acc.email,
        password: "123456",
      })
    );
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
          <Form.Item
            name="email"
            rules={[
              {
                required: true,
                message: "Masukkan alamat email atau nomor HP Anda!",
              },
              {
                validator(_, value) {
                  const val = String(value || "").trim();
                  if (!val) return Promise.resolve();
                  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
                  const isPhone = /^(\+?62|0)8[1-9][0-9]{7,12}$/.test(
                    val.replace(/[\s-]/g, "")
                  );
                  if (isEmail || isPhone) return Promise.resolve();
                  return Promise.reject(
                    new Error("Masukkan email valid atau nomor HP (08...).")
                  );
                },
              },
            ]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Email atau Nomor HP (08...)"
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
              loading={isLoading && !activeDemoKey}
              block
            >
              <LoginOutlined />
              Masuk
            </Button>
          </Form.Item>
        </Form>

        <div className="demo-credentials-note">
          <div style={{ fontWeight: 700, marginBottom: 4, color: "#880e4f" }}>
            Demo 5 Peran Sekali Klik (Sandi: 123456)
          </div>
          <div style={{ fontSize: 12, color: "#666", marginBottom: 10 }}>
            Pilih peran untuk langsung masuk ke dashboard masing-masing.
          </div>
          <div className="demo-role-grid">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.key}
                type="button"
                className={`demo-role-card ${activeDemoKey === acc.key ? "loading" : ""}`}
                disabled={isLoading}
                onClick={() => loginAsDemo(acc)}
              >
                <span className="demo-role-icon">{acc.icon}</span>
                <span className="demo-role-text">
                  <strong>
                    {activeDemoKey === acc.key ? "Masuk..." : acc.label}
                  </strong>
                  <span>{acc.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="option">
        <Divider />
        <Link to="/register">
          <Button type="link">
            Belum punya akun? Daftar dengan OTP Email / SMS
          </Button>
        </Link>
      </div>
    </div>
  );
};
