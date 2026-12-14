// React
import { FC, Dispatch, SetStateAction, useEffect } from "react";
import { useDispatch } from "react-redux";

// UI Library
import { Button, Form, Input, Select, Modal, message } from "antd";
import { PlusOutlined, CloseOutlined } from "@ant-design/icons";

// Redux
import {
  clearProductDetailsError,
  createProductReviewRequest,
} from "../../store/actions/actions";

// Custom Hooks
import { useProductDetail } from "../../hooks";

type Props = {
  visible: boolean;
  setVisible: Dispatch<SetStateAction<boolean>>;
  productId: string;
};

const { Option } = Select;

export const ProductReviewForm: FC<Props> = ({
  visible,
  setVisible,
  productId,
}: Props) => {
  const dispatch = useDispatch();
  const [form] = Form.useForm();

  const { productState } = useProductDetail();
  const { errors, messages } = productState;

  const onFinish = ({ rating, comment }: any) => {
    dispatch(createProductReviewRequest({ id: productId, rating, comment }));
  };

  useEffect(() => {
    if (messages.message !== null) {
      form.resetFields();
      setVisible(false);
      message.success(messages.message);
    }
  }, [form, messages.message, setVisible]);

  useEffect(() => {
    if (errors.results !== null) {
      message.error(errors.results.message);
      dispatch(clearProductDetailsError());
    }
  }, [dispatch, errors.results]);

  return (
    <Modal
      title="Tulis Ulasan Produk"
      centered
      visible={visible}
      footer={null}
      onCancel={() => setVisible(false)}
    >
      <Form
        form={form}
        name="review_form"
        initialValues={{ rating: 5 }}
        onFinish={onFinish}
      >
        <Form.Item
          name="rating"
          rules={[{ required: true, message: "Pilih rating produk" }]}
        >
          <Select style={{ width: "100%" }}>
            <Option value={1}>1 - Kurang Baik</Option>
            <Option value={2}>2 - Cukup</Option>
            <Option value={3}>3 - Baik</Option>
            <Option value={4}>4 - Sangat Baik</Option>
            <Option value={5}>5 - Sempurna</Option>
          </Select>
        </Form.Item>
        <Form.Item
          name="comment"
          rules={[{ required: true, message: "Masukkan ulasan Anda" }]}
        >
          <Input.TextArea
            allowClear
            rows={4}
            placeholder="Bagikan pengalaman belanja Anda di Pasar Arjawinangun..."
          />
        </Form.Item>
        <Form.Item>
          <Button
            block
            size="large"
            type="primary"
            htmlType="submit"
            style={{ marginBottom: 8 }}
          >
            <PlusOutlined />
            Kirim Ulasan
          </Button>
          <Button
            block
            size="large"
            onClick={() => setVisible(false)}
          >
            <CloseOutlined />
            Batal
          </Button>
        </Form.Item>
      </Form>
    </Modal>
  );
};
