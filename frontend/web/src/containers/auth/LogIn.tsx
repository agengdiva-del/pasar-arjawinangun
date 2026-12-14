// React
import { FC, useEffect } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Button, Divider, Form, Input, message } from "antd";
import { LockOutlined, UserOutlined, LoginOutlined } from "@ant-design/icons";

// Redux
import { clearAuthError, loginAuthRequest } from "../../store/actions/actions";

// Custom Hooks
import { useAuth } from "../../hooks";

type submitProps = {
  email: string;
  password: string;
};

export const LogIn: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [form] = Form.useForm();

  const { authState } = useAuth();
  const { errors, auth } = authState;

  useEffect(() => {
    if (errors.results) {
      message.error(errors.results.message);
      dispatch(clearAuthError());
    }
  }, [dispatch, errors.results]);

  useEffect(() => {
    if (auth) {
      history.push("/");
    }
  }, [history, auth]);

  const onFinish = ({ email, password }: submitProps) => {
    dispatch(loginAuthRequest({ email, password }));
  };

  const fillDemo = (email: string) => {
    form.setFieldsValue({ email, password: "123456" });
  };

  return (
    <div className="page-shell">
      <div className="form">
        <Form form={form} name="normal_login" onFinish={onFinish}>
          <h2>
            <span>Masuk Pasar Arjawinangun</span>
            <LoginOutlined style={{ color: "#ee4d2d" }} />
          </h2>
          <Form.Item
            name="email"
            rules={[{ required: true, message: "Masukkan alamat email Anda!" }]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Alamat Email"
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
            />
          </Form.Item>
          <Form.Item>
            <Button type="primary" size="large" htmlType="submit" block>
              <LoginOutlined />
              Masuk
            </Button>
          </Form.Item>
        </Form>

        <div className="demo-credentials-note">
          <div style={{ fontWeight: 600, marginBottom: 6 }}>
            Akun Demo Tersedia (Sandi: 123456):
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button size="small" onClick={() => fillDemo("ollbash4@yahoo.com")}>
              Isi Akun Pembeli
            </Button>
            <Button size="small" onClick={() => fillDemo("admin@admin.com")}>
              Isi Akun Admin Toko
            </Button>
          </div>
        </div>
      </div>

      <div className="option">
        <Divider />
        <Link to="/register">
          <Button type="link">Belum punya akun? Daftar di Pasar Arjawinangun</Button>
        </Link>
      </div>
    </div>
  );
};
