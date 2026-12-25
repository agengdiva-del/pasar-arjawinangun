// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, message } from "antd";
import {
  GoogleOutlined,
  LockOutlined,
  MailOutlined,
  MobileOutlined,
  UserAddOutlined,
  UserOutlined,
} from "@ant-design/icons";

// Redux
import {
  registerAuthSuccess,
  clearAuthError,
  clearUserProfile,
  getUserProfileRequest,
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
import {
  getRoleDashboardPath,
  ROLE_OPTIONS,
  SelfRegisterRole,
} from "../../utils/roles";

type submitProps = {
  name: string;
  email: string;
  phone?: string;
  password: string;
  password2: string;
};

export const Register: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [form] = Form.useForm();
  const [formError, setFormError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<SelfRegisterRole>("buyer");

  const { authState } = useAuth();
  const firebase = useFirebase();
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
      message.success("Pendaftaran berhasil! Mengarahkan ke halaman peran Anda...");
      history.push(getRoleDashboardPath(auth));
    }
  }, [history, auth]);

  const handleGoogleSignUp = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      const user = await firebase.signInWithGoogle(selectedRole);
      if (user === null) {
        message.info("Mengalihkan ke halaman login Google...");
      }
    } catch (err: any) {
      const msg = err?.message || "Gagal mendaftar dengan akun Google.";
      setFormError(msg);
      message.error(msg);
    } finally {
      setGoogleLoading(false);
    }
  };

  const onFinish = async ({ name, email, phone, password }: submitProps) => {
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone ? phone.trim() : "";

    setFormError(null);
    setSubmitLoading(true);
    try {
      // In APK builds without a remote HTTPS API endpoint, register directly via Firebase Auth + Firestore
      if (shouldSkipBackendCalls()) {
        if (!firebase.configured) {
          throw new Error(
            "Konfigurasi Firebase belum tersedia dan URL backend APK belum diatur."
          );
        }
        await firebase.registerWithEmail({
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          password,
          role: selectedRole,
        });
        return;
      }

      // Try backend registration first when API is reachable
      try {
        const res: any = await API.registerUser({
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          password,
          role: selectedRole,
        });
        const data = res?.data;
        if (
          res?.status !== 201 ||
          !data ||
          typeof data !== "object" ||
          !("token" in data)
        ) {
          throw new Error(
            data?.message || data?.error || "Gagal mendaftarkan akun baru."
          );
        }
        dispatch(clearUserProfile());
        dispatch(registerAuthSuccess(data));
        dispatch(getUserProfileRequest());
        return;
      } catch (backendErr: any) {
        // Fallback directly to Firebase Auth + Firestore users/{uid} when backend is 502/503/504/timeout/HTML
        if (firebase.configured && isBackendUnavailableError(backendErr)) {
          message.info(
            "Backend sedang tidak terjangkau — mendaftarkan akun langsung ke Firebase."
          );
          await firebase.registerWithEmail({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            password,
            role: selectedRole,
          });
          return;
        }
        throw backendErr;
      }
    } catch (err: any) {
      const msg = getCustomError(err).message;
      setFormError(msg);
      message.error(msg);
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="form">
        <Form
          form={form}
          name="normal_register"
          onFinish={onFinish}
          layout="vertical"
        >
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

          {firebase.configured && (
            <>
              <Button
                type="primary"
                size="large"
                block
                loading={googleLoading}
                onClick={handleGoogleSignUp}
                style={{
                  background: "#e91e63",
                  borderColor: "#e91e63",
                  marginBottom: 10,
                }}
              >
                <GoogleOutlined />
                Daftar Cepat dengan Google (Firebase)
              </Button>
              <Divider style={{ margin: "8px 0 16px", fontSize: 12, color: "#888" }}>
                {firebase.isNativeApk && !firebase.apiConfigured
                  ? "atau daftar dengan email ke Firebase"
                  : "atau daftar dengan email"}
              </Divider>
            </>
          )}

          <Form.Item
            name="name"
            label="Nama Lengkap"
            rules={[
              { required: true, message: "Masukkan nama lengkap Anda!" },
              { whitespace: true, message: "Nama lengkap tidak boleh kosong!" },
            ]}
          >
            <Input
              size="large"
              prefix={<UserOutlined />}
              placeholder="Contoh: Budi Santoso"
              autoComplete="name"
            />
          </Form.Item>

          <Form.Item label="Pilih Peran Akun" style={{ marginBottom: 14 }}>
            <div className="role-picker-grid">
              {ROLE_OPTIONS.map((opt) => {
                const active = selectedRole === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`role-picker-card ${active ? "active" : ""}`}
                    onClick={() => setSelectedRole(opt.value)}
                  >
                    <strong>{opt.label}</strong>
                    <span>{opt.desc}</span>
                  </button>
                );
              })}
            </div>
          </Form.Item>

          <Form.Item
            name="email"
            label="Alamat Email"
            rules={[
              { required: true, message: "Masukkan alamat email Anda!" },
              { type: "email", message: "Format alamat email tidak valid!" },
            ]}
          >
            <Input
              size="large"
              prefix={<MailOutlined />}
              placeholder="nama@email.com"
              autoComplete="email"
            />
          </Form.Item>

          <Form.Item
            name="phone"
            label="No. HP / WhatsApp (opsional)"
            rules={[
              {
                pattern: /^(\+?62|0)8[1-9][0-9]{7,12}$/,
                message: "Gunakan nomor HP Indonesia (contoh: 081234567890).",
              },
            ]}
          >
            <Input
              size="large"
              prefix={<MobileOutlined />}
              placeholder="Contoh: 081234567890"
              autoComplete="tel"
            />
          </Form.Item>

          <Form.Item
            name="password"
            label="Kata Sandi"
            rules={[
              { required: true, message: "Masukkan kata sandi!" },
              { min: 6, message: "Kata sandi minimal 6 karakter!" },
            ]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
            />
          </Form.Item>

          <Form.Item
            name="password2"
            label="Konfirmasi Kata Sandi"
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
              placeholder="Ulangi kata sandi"
              autoComplete="new-password"
            />
          </Form.Item>

          <Form.Item>
            <Button
              block
              size="large"
              type="primary"
              htmlType="submit"
              loading={isLoading || submitLoading}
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
