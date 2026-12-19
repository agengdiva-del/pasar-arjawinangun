// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, message } from "antd";
import {
  LockOutlined,
  UserOutlined,
  MailOutlined,
  UserAddOutlined,
} from "@ant-design/icons";

// Redux
import {
  registerAuthRequest,
  clearAuthError,
} from "../../store/actions/actions";

// Custom Hooks
import { useAuth } from "../../hooks";

type submitProps = {
  name: string;
  email: string;
  password: string;
  password2: string;
};

export const Register: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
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
      message.success("Pendaftaran berhasil! Selamat berbelanja di Pasar Arjawinangun.");
      history.push("/");
    }
  }, [history, auth]);

  const onFinish = ({ name, email, password }: submitProps) => {
    setFormError(null);
    dispatch(
      registerAuthRequest({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      })
    );
  };

  return (
    <div className="page-shell">
      <div className="form">
        <Form name="normal_register" onFinish={onFinish}>
          <h2>
            <span>Daftar Akun Baru</span>
            <UserAddOutlined style={{ color: "#e91e63" }} />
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
            name="name"
            rules={[
              { required: true, message: "Masukkan nama lengkap Anda!" },
              { whitespace: true, message: "Nama lengkap tidak boleh kosong!" },
            ]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Nama Lengkap"
              autoComplete="name"
            />
          </Form.Item>
          <Form.Item
            name="email"
            rules={[
              { required: true, message: "Masukkan alamat email Anda!" },
              { type: "email", message: "Format alamat email tidak valid!" },
            ]}
          >
            <Input
              size="large"
              prefix={<MailOutlined />}
              placeholder="Alamat Email"
              autoComplete="email"
            />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[
              { required: true, message: "Masukkan kata sandi!" },
              { min: 6, message: "Kata sandi minimal 6 karakter!" },
            ]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="Kata Sandi (min. 6 karakter)"
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item
            name="password2"
            dependencies={["password"]}
            hasFeedback
            rules={[
              { required: true, message: "Konfirmasi kata sandi Anda!" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(
                    new Error("Konfirmasi kata sandi tidak sesuai!")
                  );
                },
              }),
            ]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="Konfirmasi Kata Sandi"
              autoComplete="new-password"
            />
          </Form.Item>
          <Form.Item>
            <Button
              block
              size="large"
              type="primary"
              htmlType="submit"
              loading={isLoading}
            >
              <UserAddOutlined />
              Daftar Sekarang
            </Button>
          </Form.Item>
        </Form>
      </div>
      <div className="option">
        <Divider />
        <Link to="/login">
          <Button type="link">Sudah punya akun? Masuk di sini</Button>
        </Link>
      </div>
    </div>
  );
};
