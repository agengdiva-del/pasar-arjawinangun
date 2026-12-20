// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, Radio, message } from "antd";
import {
  LockOutlined,
  UserOutlined,
  MailOutlined,
  MobileOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
  UserAddOutlined,
} from "@ant-design/icons";

// Redux
import {
  registerAuthRequest,
  clearAuthError,
} from "../../store/actions/actions";

// API & Helpers
import * as API from "../../services/api";
import { getCustomError } from "../../utils/api-helper";

// Custom Hooks
import { useAuth } from "../../hooks";

type VerificationChannel = "email" | "sms";

type submitProps = {
  name: string;
  email?: string;
  phone?: string;
  otpCode: string;
  password: string;
  password2: string;
};

export const Register: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [form] = Form.useForm();
  const [formError, setFormError] = useState<string | null>(null);
  const [channel, setChannel] = useState<VerificationChannel>("email");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [otpSentInfo, setOtpSentInfo] = useState<{
    message: string;
    maskedContact: string;
    demoMode?: boolean;
    demoOtp?: string;
  } | null>(null);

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
        "Pendaftaran & verifikasi berhasil! Selamat berbelanja di Pasar Arjawinangun."
      );
      history.push("/profile");
    }
  }, [history, auth]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleChannelChange = (nextChannel: VerificationChannel) => {
    setChannel(nextChannel);
    setOtpSentInfo(null);
    setFormError(null);
    form.setFieldsValue({ otpCode: "" });
  };

  const handleSendOtp = async () => {
    setFormError(null);
    const fieldName = channel === "email" ? "email" : "phone";
    try {
      await form.validateFields([fieldName]);
    } catch {
      return;
    }

    const contact = String(form.getFieldValue(fieldName) || "").trim();
    if (!contact) return;

    setSendingOtp(true);
    try {
      const res = await API.sendRegistrationOtpApi({ channel, contact });
      const data = res?.data || {};
      setOtpSentInfo({
        message: data.message || "Kode OTP berhasil dikirim.",
        maskedContact: data.contactMasked || data.maskedContact || contact,
        demoMode: Boolean(data.demoMode),
        demoOtp: data.demoOtp,
      });
      setCooldown(Number(data.retryAfterSec || 30));
      message.success(
        data.demoMode
          ? "Mode Demo: Kode OTP ditampilkan pada layar."
          : `Kode OTP dikirim ke ${data.contactMasked || data.maskedContact || contact}.`
      );
    } catch (err: any) {
      const msg = getCustomError(err).message;
      setFormError(msg);
      message.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const onFinish = ({ name, email, phone, otpCode, password }: submitProps) => {
    setFormError(null);
    dispatch(
      registerAuthRequest({
        name: name.trim(),
        email: email ? email.trim().toLowerCase() : "",
        phone: phone ? phone.trim() : "",
        password,
        verificationMethod: channel,
        otpCode: String(otpCode || "").trim(),
      })
    );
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

          <div className="otp-channel-box">
            <div className="otp-channel-label">Pilih Metode Verifikasi OTP</div>
            <Radio.Group
              value={channel}
              onChange={(e) => handleChannelChange(e.target.value)}
              buttonStyle="solid"
              style={{ width: "100%", display: "flex" }}
            >
              <Radio.Button
                value="email"
                style={{ flex: 1, textAlign: "center" }}
              >
                <MailOutlined /> Email
              </Radio.Button>
              <Radio.Button
                value="sms"
                style={{ flex: 1, textAlign: "center" }}
              >
                <MobileOutlined /> SMS (No. HP)
              </Radio.Button>
            </Radio.Group>
          </div>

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
            rules={
              channel === "email"
                ? [
                    { required: true, message: "Masukkan alamat email Anda!" },
                    { type: "email", message: "Format alamat email tidak valid!" },
                  ]
                : [{ type: "email", message: "Format alamat email tidak valid!" }]
            }
          >
            <Input
              size="large"
              prefix={<MailOutlined />}
              placeholder={
                channel === "email"
                  ? "Alamat Email (wajib untuk OTP)"
                  : "Alamat Email (opsional)"
              }
              autoComplete="email"
            />
          </Form.Item>

          <Form.Item
            name="phone"
            rules={
              channel === "sms"
                ? [
                    { required: true, message: "Masukkan nomor HP aktif!" },
                    {
                      pattern: /^(\+?62|0)8[1-9][0-9]{7,12}$/,
                      message: "Gunakan format nomor HP Indonesia (contoh: 081234567890).",
                    },
                  ]
                : [
                    {
                      pattern: /^(\+?62|0)8[1-9][0-9]{7,12}$/,
                      message: "Gunakan format nomor HP Indonesia (contoh: 081234567890).",
                    },
                  ]
            }
          >
            <Input
              size="large"
              prefix={<MobileOutlined />}
              placeholder={
                channel === "sms"
                  ? "No. HP / WhatsApp (wajib, cth: 081234567890)"
                  : "No. HP / WhatsApp (opsional)"
              }
              autoComplete="tel"
            />
          </Form.Item>

          <div className="otp-send-row">
            <Form.Item
              name="otpCode"
              style={{ flex: 1, marginBottom: 0 }}
              rules={[
                { required: true, message: "Masukkan 6 digit kode OTP!" },
                {
                  pattern: /^[0-9]{6}$/,
                  message: "Kode OTP harus 6 digit angka.",
                },
              ]}
            >
              <Input
                size="large"
                maxLength={6}
                prefix={<SafetyCertificateOutlined />}
                placeholder="Kode OTP 6 Digit"
                inputMode="numeric"
              />
            </Form.Item>
            <Button
              size="large"
              onClick={handleSendOtp}
              loading={sendingOtp}
              disabled={cooldown > 0}
              className="otp-send-btn"
            >
              <SendOutlined />
              {cooldown > 0 ? `Ulang (${cooldown}d)` : "Kirim OTP"}
            </Button>
          </div>

          {otpSentInfo ? (
            <Alert
              type={otpSentInfo.demoMode ? "warning" : "success"}
              showIcon
              style={{ marginTop: 10, marginBottom: 14 }}
              message={
                otpSentInfo.demoMode
                  ? `Mode Demo (${channel === "sms" ? "SMS" : "Email"} belum terhubung gateway)`
                  : `OTP dikirim ke ${otpSentInfo.maskedContact}`
              }
              description={
                otpSentInfo.demoOtp ? (
                  <div>
                    Kode OTP uji coba Anda:{" "}
                    <strong className="otp-demo-code">{otpSentInfo.demoOtp}</strong>
                    <div style={{ fontSize: 11.5, marginTop: 2 }}>
                      Berlaku 10 menit (sekali pakai).
                    </div>
                  </div>
                ) : (
                  otpSentInfo.message
                )
              }
            />
          ) : (
            <div style={{ height: 14 }} />
          )}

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

          <Form.Item style={{ marginBottom: 4 }}>
            <Button
              block
              size="large"
              type="primary"
              htmlType="submit"
              loading={isLoading}
            >
              <UserAddOutlined />
              Verifikasi &amp; Daftar Sekarang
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
