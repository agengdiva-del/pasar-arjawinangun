// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, message } from "antd";
import { LockOutlined, LoginOutlined, UserOutlined } from "@ant-design/icons";

// Redux
import { clearAuthError, loginAuthRequest } from "../../store/actions/actions";

// Custom Hooks
import { useAuth } from "../../hooks";

type submitProps = {
  email: string;
  password: string;
};

const DEMO_ACCOUNTS = [
  { label: "Pembeli", email: "pembeli@pasar.id" },
  { label: "Pedagang", email: "pedagang@pasar.id" },
  { label: "Kurir Lokal", email: "kurir@pasar.id" },
  { label: "Penyedia Jasa", email: "jasa@pasar.id" },
  { label: "Admin Pasar", email: "admin@admin.com" },
];

export const LogIn: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [form] = Form.useForm();
  const [formError, setFormError] = useState<string | null>(null);

  const { authState } = useAuth();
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
      history.push("/");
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

  const fillDemo = (email: string) => {
    setFormError(null);
    form.setFieldsValue({ email, password: "123456" });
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
              { required: true, message: "Masukkan alamat email Anda!" },
              { type: "email", message: "Format email tidak valid!" },
            ]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Alamat Email"
              autoComplete="email"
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
          <div style={{ fontWeight: 600, marginBottom: 6 }}>
            Akun Demo 5 Peran (Sandi: 123456):
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <Button
                key={acc.email}
                size="small"
                onClick={() => fillDemo(acc.email)}
              >
                {acc.label}
              </Button>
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
