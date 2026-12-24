// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, message } from "antd";
import { GoogleOutlined, LockOutlined, LoginOutlined, UserOutlined } from "@ant-design/icons";

// Redux
import { clearAuthError, loginAuthRequest } from "../../store/actions/actions";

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

  const onFinish = ({ email, password }: submitProps) => {
    setFormError(null);
    dispatch(
      loginAuthRequest({
        email: email.trim().toLowerCase(),
        password,
      })
    );
  };

  const loginDemo = (email: string) => {
    setFormError(null);
    form.setFieldsValue({ email, password: "123456" });
    dispatch(loginAuthRequest({ email, password: "123456" }));
  };

  const handleGoogleLogin = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      await firebase.signInWithGoogle();
    } catch (err: any) {
      setFormError(err?.message || "Gagal masuk dengan akun Google.");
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
                atau masuk manual / demo lokal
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
              loading={isLoading}
              block
            >
              <LoginOutlined />
              Masuk
            </Button>
          </Form.Item>
        </Form>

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
                disabled={isLoading}
                onClick={() => loginDemo(acc.email)}
              >
                <strong>{acc.label}</strong>
                <span>{acc.desc}</span>
              </button>
            ))}
          </div>
        </div>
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
