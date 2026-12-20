// React
import { FC, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";

// UI Library
import { Alert, Button, Divider, Form, Input, Select, Tag, message } from "antd";
import {
  CheckCircleOutlined,
  LockOutlined,
  MailOutlined,
  MessageOutlined,
  MobileOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  SendOutlined,
  UserAddOutlined,
  UserOutlined,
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
import {
  getRoleDashboardPath,
  ROLE_OPTIONS,
  SelfRegisterRole,
} from "../../utils/roles";

type OtpChannel =
  | "whatsapp"
  | "sms"
  | "email"
  | "whatsapp_inbound"
  | "misscall"
  | "voice";

type submitProps = {
  name: string;
  email?: string;
  phone?: string;
  otpCode?: string;
  password: string;
  password2: string;
};

const CHANNEL_OPTIONS: Array<{ value: OtpChannel; label: string; hint: string }> = [
  { value: "whatsapp", label: "WhatsApp", hint: "Kode OTP dikirim ke WhatsApp Anda" },
  { value: "sms", label: "SMS", hint: "Kode OTP dikirim melalui SMS" },
  { value: "email", label: "Email", hint: "Kode OTP dikirim ke alamat email Anda" },
  {
    value: "whatsapp_inbound",
    label: "WhatsApp Inbound",
    hint: "Tanpa ketik kode — kirim pesan ke WA resmi verifikasi",
  },
  {
    value: "misscall",
    label: "Missed Call",
    hint: "Lengkapi digit terakhir dari nomor panggilan masuk",
  },
  {
    value: "voice",
    label: "Voice Call",
    hint: "Kode OTP 4 digit dibacakan melalui panggilan suara",
  },
];

function getSafeHttpsUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const Register: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [form] = Form.useForm();
  const [formError, setFormError] = useState<string | null>(null);

  const [otpConfigured, setOtpConfigured] = useState<boolean | null>(null);
  const [selectedRole, setSelectedRole] = useState<SelfRegisterRole>("buyer");
  const [channel, setChannel] = useState<OtpChannel>("whatsapp");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [checkingOtp, setCheckingOtp] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const externalIdRef = useRef<string>("");

  const [otpSession, setOtpSession] = useState<{
    otp_id: string;
    external_id: string;
    channel: OtpChannel;
    destination_masked: string;
    status: string;
    expires_at: string;
    verified: boolean;
    low_balance?: boolean;
    billing_note?: string;
    verification?: {
      wa_number?: string;
      message?: string;
      wa_link?: string;
      prefix?: string;
      otp_length?: number;
    };
  } | null>(null);

  const { authState } = useAuth();
  const { errors, auth, isLoading } = authState;

  useEffect(() => {
    API.fetchOtpConfigApi()
      .then((res: any) => {
        setOtpConfigured(Boolean(res?.data?.data?.configured));
      })
      .catch(() => setOtpConfigured(false));
  }, []);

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

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Auto-poll whatsapp_inbound transaction status until verified or expired
  useEffect(() => {
    if (
      !otpSession ||
      otpSession.channel !== "whatsapp_inbound" ||
      otpSession.verified ||
      otpSession.status === "expired" ||
      otpSession.status === "failed"
    ) {
      return;
    }

    const timer = setInterval(() => {
      API.getOtpStatusApi(otpSession.otp_id)
        .then((res: any) => {
          const data = res?.data?.data;
          if (!data) return;
          setOtpSession((prev) => (prev ? { ...prev, ...data } : data));
          if (data.verified || data.status === "verified") {
            message.success("Nomor WhatsApp berhasil diverifikasi!");
          } else if (data.status === "expired") {
            setFormError("Sesi WhatsApp Inbound telah kedaluwarsa. Silakan buat tautan baru.");
          }
        })
        .catch(() => {});
    }, 4000);

    return () => clearInterval(timer);
  }, [otpSession]);

  const handleChannelChange = (nextChannel: OtpChannel) => {
    setChannel(nextChannel);
    setOtpSession(null);
    setFormError(null);
    externalIdRef.current = "";
    form.setFieldsValue({ otpCode: "" });
  };

  const handleDestinationEdited = () => {
    if (otpSession) {
      setOtpSession(null);
      externalIdRef.current = "";
    }
  };

  const handleSendOtp = async () => {
    setFormError(null);

    if (channel === "email") {
      try {
        await form.validateFields(["email"]);
      } catch {
        return;
      }
    } else if (channel !== "whatsapp_inbound") {
      try {
        await form.validateFields(["phone"]);
      } catch {
        return;
      }
    }

    const rawDestination =
      channel === "email"
        ? String(form.getFieldValue("email") || "").trim()
        : String(form.getFieldValue("phone") || "").trim();

    if (!externalIdRef.current) {
      externalIdRef.current = `signup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }

    setSendingOtp(true);
    try {
      const res = await API.requestOtpApi({
        channel,
        ...(rawDestination ? { destination: rawDestination } : {}),
        external_id: externalIdRef.current,
      });
      const data = res?.data?.data;
      if (data?.otp_id) {
        setOtpSession(data);
        setCooldown(30);
        if (data.low_balance) {
          message.warning("Saldo kredit OTP.ID menipis. Admin disarankan melakukan top-up.");
        }
        message.success(
          channel === "whatsapp_inbound"
            ? "Tautan WhatsApp Inbound siap. Ketuk tombol di bawah untuk verifikasi."
            : `OTP dikirim melalui ${channel.toUpperCase()} ke ${data.destination_masked}.`
        );
      }
    } catch (err: any) {
      const errData = err?.response?.data?.error;
      const msg = errData?.message || getCustomError(err).message;
      // Clear external_id on terminal validation/balance errors so next attempt creates a fresh order
      if (
        errData?.code === "INVALID_NUMBER" ||
        errData?.code === "INVALID_EMAIL" ||
        errData?.code === "INSUFFICIENT_BALANCE" ||
        errData?.code === "OTP_NOT_CONFIGURED"
      ) {
        externalIdRef.current = "";
      }
      setFormError(msg);
      message.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleCheckOtpCode = async () => {
    if (!otpSession) return;
    setFormError(null);

    if (otpSession.channel !== "whatsapp_inbound") {
      try {
        await form.validateFields(["otpCode"]);
      } catch {
        return;
      }
    }

    const code = String(form.getFieldValue("otpCode") || "").trim();
    const destination =
      channel === "email"
        ? String(form.getFieldValue("email") || "").trim()
        : String(form.getFieldValue("phone") || "").trim();

    setCheckingOtp(true);
    try {
      const res = await API.verifyOtpApi({
        otp_id: otpSession.otp_id,
        otp: code,
        channel: otpSession.channel,
        ...(destination ? { destination } : {}),
      });
      const data = res?.data?.data;
      if (data?.verified) {
        setOtpSession((prev) => (prev ? { ...prev, verified: true, status: "verified" } : prev));
        message.success("Kode OTP terverifikasi! Silakan lanjutkan pendaftaran.");
      } else if (data?.reason === "waiting") {
        message.info("Pesan WhatsApp Anda belum terdeteksi. Kirim pesan lalu cek lagi.");
      } else {
        setFormError("Kode OTP tidak sesuai. Periksa kembali kode yang Anda terima.");
        message.error("Kode OTP tidak sesuai.");
      }
    } catch (err: any) {
      const errData = err?.response?.data?.error;
      const msg = errData?.message || getCustomError(err).message;
      setFormError(msg);
      message.error(msg);
      if (
        errData?.code === "OTP_EXPIRED" ||
        errData?.code === "TOO_MANY_ATTEMPTS" ||
        errData?.code === "ALREADY_USED"
      ) {
        setOtpSession(null);
        externalIdRef.current = "";
      }
    } finally {
      setCheckingOtp(false);
    }
  };

  const onFinish = ({ name, email, phone, otpCode, password }: submitProps) => {
    setFormError(null);

    if (otpConfigured && !otpSession) {
      setFormError("Silakan minta dan verifikasi OTP terlebih dahulu sebelum mendaftar.");
      return;
    }

    if (otpConfigured && otpSession?.channel === "whatsapp_inbound" && !otpSession.verified) {
      setFormError("Selesaikan verifikasi WhatsApp Inbound terlebih dahulu.");
      return;
    }

    dispatch(
      registerAuthRequest({
        name: name.trim(),
        email: email ? email.trim().toLowerCase() : "",
        phone: phone ? phone.trim() : "",
        password,
        role: selectedRole,
        ...(otpSession
          ? {
              verificationMethod: otpSession.channel,
              otpId: otpSession.otp_id,
              otpCode: otpCode ? String(otpCode).trim() : "",
            }
          : {}),
      })
    );
  };

  const selectedMeta = CHANNEL_OPTIONS.find((c) => c.value === channel)!;
  const safeWaLink = getSafeHttpsUrl(otpSession?.verification?.wa_link);
  const isInbound = channel === "whatsapp_inbound";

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

          {otpConfigured === false && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 14 }}
              message="OTP.ID belum dikonfigurasi di server"
              description="Atur OTP_ID_API_KEY (dan opsional OTP_ID_WEBHOOK_SECRET) pada environment server untuk mengaktifkan pengiriman OTP nyata. Pendaftaran email standar tetap dapat diuji."
            />
          )}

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

          {otpConfigured !== false && (
            <Form.Item label="Saluran Verifikasi OTP.ID" style={{ marginBottom: 12 }}>
              <Select
                size="large"
                value={channel}
                onChange={(val: OtpChannel) => handleChannelChange(val)}
              >
                {CHANNEL_OPTIONS.map((opt) => (
                  <Select.Option key={opt.value} value={opt.value}>
                    {opt.label}
                  </Select.Option>
                ))}
              </Select>
              <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
                {selectedMeta.hint}
              </div>
            </Form.Item>
          )}

          <Form.Item
            name="email"
            rules={
              otpConfigured === false || channel === "email"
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
                otpConfigured === false || channel === "email"
                  ? "Alamat Email (wajib)"
                  : "Alamat Email (opsional)"
              }
              autoComplete="email"
              onChange={channel === "email" ? handleDestinationEdited : undefined}
            />
          </Form.Item>

          {otpConfigured !== false && (
            <Form.Item
              name="phone"
              rules={
                channel !== "email" && channel !== "whatsapp_inbound"
                  ? [
                      { required: true, message: "Masukkan nomor HP aktif!" },
                      {
                        pattern: /^(\+?62|0)8[1-9][0-9]{7,12}$/,
                        message: "Gunakan nomor HP Indonesia (contoh: 081234567890).",
                      },
                    ]
                  : [
                      {
                        pattern: /^(\+?62|0)8[1-9][0-9]{7,12}$/,
                        message: "Gunakan nomor HP Indonesia (contoh: 081234567890).",
                      },
                    ]
              }
            >
              <Input
                size="large"
                prefix={<MobileOutlined />}
                placeholder={
                  channel === "whatsapp_inbound"
                    ? "No. WhatsApp (opsional untuk ikat nomor)"
                    : channel !== "email"
                    ? "No. HP / WhatsApp (wajib, cth: 081234567890)"
                    : "No. HP / WhatsApp (opsional)"
                }
                autoComplete="tel"
                onChange={channel !== "email" ? handleDestinationEdited : undefined}
              />
            </Form.Item>
          )}

          {otpConfigured !== false && (
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <Button
                  size="large"
                  onClick={() => {
                    if (otpSession) {
                      externalIdRef.current = "";
                    }
                    handleSendOtp();
                  }}
                  loading={sendingOtp}
                  disabled={cooldown > 0}
                  style={{
                    borderColor: "#e91e63",
                    color: "#c2185b",
                    background: "#fff0f5",
                    fontWeight: 600,
                  }}
                  block
                >
                  <SendOutlined />
                  {cooldown > 0
                    ? `Kirim Ulang (${cooldown}d)`
                    : isInbound
                    ? "Buat Tautan WhatsApp Inbound"
                    : "Kirim Kode OTP"}
                </Button>
              </div>

              {otpSession && (
                <div
                  style={{
                    background: otpSession.verified ? "#f6ffed" : "#fff0f5",
                    border: `1px solid ${otpSession.verified ? "#b7eb8f" : "#f8bbd0"}`,
                    borderRadius: 6,
                    padding: 12,
                    marginBottom: 10,
                    fontSize: 12.5,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                      marginBottom: 6,
                    }}
                  >
                    <strong>
                      {otpSession.verified ? (
                        <span style={{ color: "#2e7d32" }}>
                          <CheckCircleOutlined /> Terverifikasi
                        </span>
                      ) : (
                        <span>
                          Status:{" "}
                          {otpSession.status === "pending"
                            ? "Menunggu Verifikasi"
                            : otpSession.status}
                        </span>
                      )}
                    </strong>
                    <Tag color={otpSession.verified ? "green" : "magenta"}>
                      {otpSession.channel.toUpperCase()}
                    </Tag>
                  </div>

                  {otpSession.destination_masked && (
                    <div style={{ color: "#555", marginBottom: 4 }}>
                      Tujuan: <strong>{otpSession.destination_masked}</strong>
                    </div>
                  )}

                  {otpSession.expires_at && !otpSession.verified && (
                    <div style={{ color: "#666", fontSize: 11.5, marginBottom: 6 }}>
                      Berlaku hingga: {otpSession.expires_at} WIB
                    </div>
                  )}

                  {otpSession.billing_note && !otpSession.verified && (
                    <div style={{ color: "#666", fontSize: 11.5, marginBottom: 8 }}>
                      {otpSession.billing_note}
                    </div>
                  )}

                  {otpSession.channel === "misscall" &&
                    otpSession.verification?.prefix && (
                      <div style={{ color: "#c2185b", marginBottom: 8 }}>
                        <PhoneOutlined /> Lengkapi nomor panggilan yang diawali{" "}
                        <strong>{otpSession.verification.prefix}</strong>
                      </div>
                    )}

                  {isInbound && !otpSession.verified && safeWaLink && (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <a
                        href={safeWaLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ flex: 1 }}
                      >
                        <Button
                          type="primary"
                          block
                          style={{ background: "#e91e63", borderColor: "#e91e63" }}
                        >
                          <MessageOutlined /> Kirim Pesan Verifikasi WhatsApp
                        </Button>
                      </a>
                      <Button onClick={handleCheckOtpCode} loading={checkingOtp}>
                        Cek Status
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {!isInbound && otpSession && !otpSession.verified && (
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                  <Form.Item
                    name="otpCode"
                    style={{ flex: 1, marginBottom: 0 }}
                    rules={[
                      { required: true, message: "Masukkan kode OTP!" },
                      {
                        pattern: /^[0-9]{4,8}$/,
                        message: "Kode OTP harus 4–8 digit angka.",
                      },
                    ]}
                  >
                    <Input
                      size="large"
                      maxLength={8}
                      prefix={<SafetyCertificateOutlined />}
                      placeholder={
                        channel === "voice"
                          ? "Kode OTP 4 Digit"
                          : "Kode OTP (4–8 Digit)"
                      }
                      inputMode="numeric"
                    />
                  </Form.Item>
                  <Button
                    size="large"
                    onClick={handleCheckOtpCode}
                    loading={checkingOtp}
                  >
                    Verifikasi
                  </Button>
                </div>
              )}
            </div>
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
