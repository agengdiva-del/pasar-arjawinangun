// React
import { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { useHistory } from "react-router-dom";

// UI Library
import {
  message,
  Button,
  Card,
  InputNumber,
  PageHeader,
  Popconfirm,
  Table,
  Tag,
} from "antd";
import {
  DeleteOutlined,
  SwapOutlined,
  PlusOutlined,
  ReloadOutlined,
  QuestionCircleOutlined,
} from "@ant-design/icons";

// Redux
import {
  getUserListRequest,
  userDeleteRequest,
  updatePrivilegeRequest,
  getProductListRequest,
  clearProductList,
  productDeleteRequest,
  updateProductRequest,
  getOrderListRequest,
  clearAdminError,
} from "../../store/actions/actions";

// Custom Components
import { Loading } from "../../components/Loading";
import { ProductForm } from "./ProductForm";
import { formatRupiah } from "../../utils/format";

// Custom Hooks
import { useAuth } from "../../hooks/useAuth";
import { useAdmin } from "../../hooks/useAdmin";
import { useProductList } from "../../hooks/useProductList";

export const Admin: FC = () => {
  const dispatch = useDispatch();
  const history = useHistory();
  const [visible, setVisible] = useState(false);
  const [Count, setCount] = useState<number | null>(null);
  const [Price, setPrice] = useState<number | null>(null);
  const { authState } = useAuth();
  const { adminState } = useAdmin();
  const { productList } = useProductList();
  const { isLoading, errors, messages, users, orders } = adminState;

  const deleteUser = (id: string) => {
    if (id) {
      dispatch(userDeleteRequest(id));
    }
  };

  const updateUser = ({ _id, isAdmin }: any) => {
    if (_id) {
      dispatch(updatePrivilegeRequest({ id: _id, isAdmin: !isAdmin }));
    }
  };

  const deleteProduct = (id: string) => {
    dispatch(productDeleteRequest(id));
    dispatch(clearProductList());
  };

  const updateProduct = ({ id, count, price }: any) => {
    dispatch(updateProductRequest({ id, count, price }));
    dispatch(clearProductList());
    setCount(null);
    setPrice(null);
  };

  const productColumns = [
    { title: "Nama Produk", dataIndex: "name" },
    { title: "Merek", dataIndex: "brand" },
    { title: "Kategori", dataIndex: "category" },
    {
      title: "Harga (Rp)",
      dataIndex: "price",
      render: (price: number) => (
        <InputNumber
          defaultValue={price}
          step={1000}
          onChange={(value: any) => setPrice(value)}
        />
      ),
    },
    {
      title: "Status",
      dataIndex: "count",
      render: (count: number) =>
        count > 0 ? (
          <Tag color="green">Tersedia</Tag>
        ) : (
          <Tag color="red">Habis</Tag>
        ),
    },
    {
      title: "Stok",
      dataIndex: "count",
      render: (count: number) => (
        <InputNumber
          defaultValue={count}
          onChange={(value: any) => setCount(value)}
        />
      ),
    },
    {
      title: "Simpan",
      render: ({ _id, count, price }: any) => (
        <Popconfirm
          title="Perbarui produk ini?"
          onConfirm={() =>
            updateProduct({
              id: _id,
              count: Count !== null ? Count : count,
              price: Price !== null ? Price : price,
            })
          }
          okText="Ya"
          cancelText="Batal"
        >
          <Button>
            <ReloadOutlined /> Perbarui
          </Button>
        </Popconfirm>
      ),
    },
    {
      title: "Hapus",
      render: ({ _id }: any) => (
        <Popconfirm
          title="Hapus produk ini?"
          icon={<QuestionCircleOutlined style={{ color: "red" }} />}
          onConfirm={() => deleteProduct(_id)}
          okText="Ya"
          cancelText="Batal"
        >
          <Button type="primary" danger>
            <DeleteOutlined />
          </Button>
        </Popconfirm>
      ),
    },
  ];

  const userColumns = [
    { title: "Nama", dataIndex: "name" },
    { title: "Email", dataIndex: "email" },
    {
      title: "Peran",
      dataIndex: "isAdmin",
      render: (isAdmin: boolean) =>
        isAdmin ? (
          <Tag color="orange">Admin</Tag>
        ) : (
          <Tag color="default">Pembeli</Tag>
        ),
    },
    {
      title: "Ubah Peran",
      render: ({ _id, isAdmin }: any) => (
        <Popconfirm
          title="Ubah hak akses pengguna ini?"
          onConfirm={() => updateUser({ _id, isAdmin })}
          okText="Ya"
          cancelText="Batal"
        >
          <Button>
            <SwapOutlined /> Ubah
          </Button>
        </Popconfirm>
      ),
    },
    {
      title: "Hapus",
      render: ({ _id }: any) => (
        <Popconfirm
          title="Hapus pengguna ini?"
          onConfirm={() => deleteUser(_id)}
          okText="Ya"
          cancelText="Batal"
        >
          <Button type="primary" danger>
            <DeleteOutlined />
          </Button>
        </Popconfirm>
      ),
    },
  ];

  const orderColumns = [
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
    { title: "Jumlah", dataIndex: "totalItems" },
    {
      title: "Total",
      dataIndex: "totalPrice",
      render: (val: number) => (
        <span className="tabular-nums">{formatRupiah(val)}</span>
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

  useEffect(() => {
    if (authState.auth?.isAdmin) {
      dispatch(getUserListRequest());
    } else {
      history.push("/");
    }
  }, [authState.auth?.isAdmin, dispatch, history]);

  useEffect(() => {
    if (!productList.products) {
      dispatch(getProductListRequest());
    }
  }, [dispatch, productList.products]);

  useEffect(() => {
    if (!orders) {
      dispatch(getOrderListRequest());
    }
  }, [dispatch, orders]);

  useEffect(() => {
    if (errors.results) {
      message.error(errors.results.message);
      dispatch(clearAdminError());
      history.push("/");
    }
  }, [dispatch, errors.results, history]);

  useEffect(() => {
    if (messages.message) {
      message.success(messages.message);
    }
  }, [messages.message]);

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 16px" }}
          onBack={() => history.goBack()}
          title="Panel Admin Pasar Arjawinangun"
          extra={
            <Button type="primary" onClick={() => setVisible(!visible)}>
              <PlusOutlined /> Tambah Produk Baru
            </Button>
          }
        />

        <ProductForm visible={visible} setVisible={setVisible} />

        <Card title="Daftar Pesanan Masuk" style={{ marginBottom: 16 }}>
          {isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={orderColumns}
              dataSource={Array.isArray(orders) ? orders : []}
              rowKey={(order) => order._id!}
              scroll={{ x: true }}
            />
          )}
        </Card>

        <Card title="Katalog Produk" style={{ marginBottom: 16 }}>
          {isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={productColumns}
              dataSource={
                Array.isArray(productList.products) ? productList.products : []
              }
              rowKey={(product) => product._id!}
              scroll={{ x: true }}
            />
          )}
        </Card>

        <Card title="Daftar Pengguna">
          {isLoading ? (
            <Loading />
          ) : (
            <Table
              columns={userColumns}
              dataSource={Array.isArray(users) ? users : []}
              rowKey={(user) => user._id}
              scroll={{ x: true }}
            />
          )}
        </Card>
      </div>
    </div>
  );
};
