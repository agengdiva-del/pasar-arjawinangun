// React
import { FC, useEffect } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Button, Divider, Form, Input, message } from "antd";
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

  const onFinish = ({ name, email, password }: submitProps) => {
    dispatch(registerAuthRequest({ name, email, password }));
  };

  return (
    <div className="page-shell">
      <div className="form">
        <Form name="normal_register" onFinish={onFinish}>
          <h2>
            <span>Daftar Akun Baru</span>
            <UserAddOutlined style={{ color: "#ee4d2d" }} />
          </h2>
          <Form.Item
            name="name"
            rules={[{ required: true, message: "Masukkan nama lengkap Anda" }]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Nama Lengkap"
            />
          </Form.Item>
          <Form.Item
            name="email"
            rules={[{ required: true, message: "Masukkan alamat email Anda!" }]}
          >
            <Input
              size="large"
              prefix={<MailOutlined />}
              placeholder="Alamat Email"
            />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[{ required: true, message: "Masukkan kata sandi!" }]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="Kata Sandi"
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
            />
          </Form.Item>
          <Form.Item>
            <Button block size="large" type="primary" htmlType="submit">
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
