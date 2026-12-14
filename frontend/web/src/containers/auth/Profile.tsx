// React
import { FC, useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import {
  Button,
  Card,
  Divider,
  Empty,
  Form,
  Input,
  message,
  PageHeader,
  Avatar,
  Table,
  Tag,
} from "antd";
import {
  LockOutlined,
  UserOutlined,
  MailOutlined,
  UserSwitchOutlined,
} from "@ant-design/icons";

// Redux
import {
  getUserProfileRequest,
  updateUserProfileRequest,
  ordersListRequest,
  clearUserError,
} from "../../store/actions/actions";

// Custom Components
import { Loading } from "../../components/Loading";
import { formatRupiah } from "../../utils/format";

// Custom Hooks
import { useAuth, useOrder, useProfile } from "../../hooks";

type validationStatus = "success" | "error" | "validating";
type submitProps = {
  name?: string;
  email?: string;
  password?: string;
  password2?: string;
};

export const Profile: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();

  const [validationStatus, setValidationStatus] =
    useState<validationStatus>("success");
  const [feedback, setFeedback] = useState(false);

  const { authState } = useAuth();
  const { profileState } = useProfile();
  const { orderState } = useOrder();

  const { auth } = authState;
  const { profile, isLoading, errors } = profileState;
  const { orders } = orderState;

  useEffect(() => {
    if (errors.results) {
      message.error(errors.results.message);
      dispatch(clearUserError());
      setValidationStatus("error");
      setFeedback(true);
    }
  }, [dispatch, errors.results]);

  useEffect(() => {
    if (!auth) {
      history.push("/login");
    } else if (!profile) {
      dispatch(getUserProfileRequest());
    }
  }, [history, auth, dispatch, profile]);

  useEffect(() => {
    if (isLoading) {
      setValidationStatus("validating");
      setFeedback(true);
    } else {
      setValidationStatus("success");
      setFeedback(true);
      const timer = setTimeout(() => {
        setFeedback(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  useEffect(() => {
    if (auth) {
      dispatch(ordersListRequest());
    }
  }, [auth, dispatch]);

  const onFinish = ({ name, email, password, password2 }: submitProps) => {
    if (password !== password2) {
      message.error("Kata sandi tidak cocok!");
    } else {
      dispatch(updateUserProfileRequest({ name, email, password }));
      message.success("Profil diperbarui");
    }
  };

  const columns = [
    {
      title: "ID Pesanan",
      dataIndex: "_id",
      render: (id: string) => `#${id.slice(-6).toUpperCase()}`,
    },
    {
      title: "Pembayaran",
      dataIndex: "isPaid",
      render: (isPaid: boolean) =>
        isPaid ? (
          <Tag color="green">Lunas</Tag>
        ) : (
          <Tag color="red">Belum Bayar</Tag>
        ),
    },
    {
      title: "Pengiriman",
      dataIndex: "isDelivered",
      render: (isDelivered: boolean) =>
        isDelivered ? (
          <Tag color="green">Terkirim</Tag>
        ) : (
          <Tag color="orange">Diproses</Tag>
        ),
    },
    {
      title: "Jumlah",
      dataIndex: "totalItems",
      render: (n: number) => `${n} barang`,
    },
    {
      title: "Total",
      dataIndex: "totalPrice",
      render: (val: number) => (
        <span className="tabular-nums" style={{ fontWeight: 700, color: "#ee4d2d" }}>
          {formatRupiah(val)}
        </span>
      ),
    },
    {
      title: "Detail",
      render: ({ _id }: any) => (
        <Button onClick={() => history.push(`/orders/${_id}`)}>
          Lihat Detail
        </Button>
      ),
    },
  ];

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        {errors.results && profile === null ? (
          <div className="empty">
            <Empty description="Gagal memuat profil" />
          </div>
        ) : profile?.name ? (
          <>
            <PageHeader
              style={{ padding: "0 0 16px" }}
              onBack={() => history.goBack()}
              title="Profil Akun"
              subTitle="Pasar Arjawinangun"
            />
            <Form
              className="profile"
              name="profile_form"
              initialValues={{
                name: profile.name,
                email: profile.email,
              }}
              onFinish={onFinish}
            >
              <div style={{ textAlign: "center", marginBottom: 20 }}>
                <Avatar
                  style={{ backgroundColor: "#ee4d2d", fontSize: 28 }}
                  size={76}
                >
                  {profile.name.charAt(0).toUpperCase()}
                </Avatar>
              </div>
              <Form.Item
                name="name"
                hasFeedback={feedback}
                validateStatus={validationStatus as any}
              >
                <Input prefix={<UserOutlined />} placeholder="Nama Lengkap" />
              </Form.Item>
              <Form.Item
                name="email"
                hasFeedback={feedback}
                validateStatus={validationStatus as any}
              >
                <Input prefix={<MailOutlined />} placeholder="Email" />
              </Form.Item>
              <Form.Item
                name="password"
                hasFeedback={feedback}
                validateStatus={validationStatus as any}
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  placeholder="Kata Sandi Baru (opsional)"
                />
              </Form.Item>
              <Form.Item
                name="password2"
                hasFeedback={feedback}
                validateStatus={validationStatus as any}
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  placeholder="Konfirmasi Kata Sandi Baru"
                />
              </Form.Item>
              <Form.Item>
                <Button type="primary" htmlType="submit" block size="large">
                  <UserSwitchOutlined /> Simpan Perubahan Profil
                </Button>
              </Form.Item>
            </Form>

            <Divider />
            <Card title="Riwayat Pesanan Saya" bordered>
              {Array.isArray(orders) && orders.length > 0 ? (
                <Table
                  columns={columns}
                  dataSource={orders}
                  rowKey={(order) => order._id}
                  scroll={{ x: true }}
                />
              ) : (
                <Empty description="Belum ada pesanan" />
              )}
            </Card>
          </>
        ) : (
          <Loading />
        )}
      </div>
    </div>
  );
};
