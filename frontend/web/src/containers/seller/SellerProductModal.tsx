import { ChangeEvent, FC, useEffect, useState } from "react";
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  message,
} from "antd";
import {
  CameraOutlined,
  DeleteOutlined,
  PlusOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import { Product } from "../../store/@types";
import { getFallbackImage } from "../../utils/format";
import { useAuth } from "../../hooks";
import { useFirebase } from "../../components/FirebaseProvider";
import {
  getFriendlyFirestoreError,
  isOfflineFirestoreError,
  saveFirebaseProduct,
} from "../../services/firebaseService";

const MAX_UPLOAD_BYTES = 1024 * 1024; // Ketat di bawah 1 MB
const MAX_STORED_DATA_URL_CHARS = 240000;

const CATEGORY_OPTIONS = [
  "Sayur & Bumbu",
  "Buah Segar",
  "Daging & Ikan",
  "Pasar Ayam",
  "Beras & Sembako",
  "Jajanan & Kuliner",
  "Kebutuhan Rumah",
  "Toko Bangunan",
  "Alat Tukang",
  "ATK",
  "Pasar Loak",
  "Bengkel",
  "Potong Rambut",
  "Jasa",
  "Fashion",
  "Sepatu",
  "Kuliner",
  "Elektronik",
];

type Props = {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  editingProduct?: Product | null;
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function compressImageToCompactDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const trySizes = [560, 460, 380, 320];
        const tryQualities = [0.72, 0.6, 0.48];
        let best = "";

        for (const maxSide of trySizes) {
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            if (width > height) {
              height = Math.round((height * maxSide) / width);
              width = maxSide;
            } else {
              width = Math.round((width * maxSide) / height);
              height = maxSide;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Gagal memproses foto produk."));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          for (const quality of tryQualities) {
            const candidate = canvas.toDataURL("image/jpeg", quality);
            best = candidate;
            if (candidate.length <= MAX_STORED_DATA_URL_CHARS) {
              resolve(candidate);
              return;
            }
          }
        }
        if (best && best.length <= MAX_STORED_DATA_URL_CHARS) {
          resolve(best);
        } else {
          reject(
            new Error(
              "Resolusi foto terlalu besar. Pilih foto yang lebih ringan di bawah 1 MB."
            )
          );
        }
      };
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Gagal membaca file foto."));
    reader.readAsDataURL(file);
  });
}

export const SellerProductModal: FC<Props> = ({
  visible,
  onClose,
  onSaved,
  editingProduct,
}) => {
  const { authState } = useAuth();
  const firebase = useFirebase();
  const auth = authState.auth;
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [photoData, setPhotoData] = useState<string>("");
  const [photoMeta, setPhotoMeta] = useState<string>("");
  const [photoError, setPhotoError] = useState<string>("");

  useEffect(() => {
    if (!visible) return;
    setPhotoError("");
    if (editingProduct) {
      const existingImg =
        !editingProduct.image || editingProduct.image === "/images/file.jpg"
          ? ""
          : editingProduct.image;
      setPhotoData(existingImg);
      setPhotoMeta(existingImg ? "Foto produk saat ini" : "");
      form.setFieldsValue({
        name: editingProduct.name,
        category: editingProduct.category || "Jajanan & Kuliner",
        price: editingProduct.price,
        description: editingProduct.description,
      });
    } else {
      setPhotoData("");
      setPhotoMeta("");
      form.resetFields();
      form.setFieldsValue({
        category: "Jajanan & Kuliner",
      });
    }
  }, [visible, editingProduct, form]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so user can re-select same file if needed
    e.target.value = "";
    if (!file) return;

    setPhotoError("");
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      const errMsg = "Format foto harus JPG, PNG, atau WEBP.";
      setPhotoError(errMsg);
      message.error(errMsg);
      return;
    }

    if (file.size >= MAX_UPLOAD_BYTES) {
      const errMsg = `Ukuran foto ${formatFileSize(file.size)} melebihi batas. Unggah foto di bawah 1 MB.`;
      setPhotoError(errMsg);
      message.error(errMsg);
      return;
    }

    try {
      const compressed = await compressImageToCompactDataUrl(file);
      setPhotoData(compressed);
      setPhotoMeta(`${file.name} (${formatFileSize(file.size)})`);
      message.success("Foto siap disimpan.");
    } catch (err: any) {
      const errMsg = err?.message || "Gagal memproses foto.";
      setPhotoError(errMsg);
      message.error(errMsg);
    }
  };

  const handleFinish = async (values: any) => {
    if (!firebase.firebaseUser) {
      message.info("Silakan masuk terlebih dahulu untuk menyimpan produk.");
      return;
    }

    const name = String(values.name || "").trim();
    const category = String(values.category || "Jajanan & Kuliner").trim();
    const price = Number(values.price || 0);
    const description = String(values.description || "").trim();
    const imageToSave = photoData || getFallbackImage(category);

    setSubmitting(true);
    try {
      await saveFirebaseProduct({
        id: editingProduct?._id,
        shopId: auth?.shopId,
        shopName: auth?.shopName || "Toko Pasar Arjawinangun",
        shopType: auth?.shopType || "UMKM Lokal",
        name,
        brand: editingProduct?.brand || auth?.shopName || "UMKM Lokal",
        category,
        description,
        image: imageToSave,
        price,
        count: editingProduct ? editingProduct.count : 99,
      });

      message.success(
        editingProduct?._id
          ? "Barang berhasil diperbarui."
          : "Barang baru berhasil ditambahkan."
      );
      onSaved();
      onClose();
    } catch (err: any) {
      const msg = getFriendlyFirestoreError(
        err,
        err?.message || "Gagal menyimpan barang."
      );
      if (isOfflineFirestoreError(err)) {
        message.info(msg);
      } else {
        message.error(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={editingProduct ? "Edit Barang" : "Tambah Barang Baru"}
      visible={visible}
      onCancel={onClose}
      footer={null}
      width={500}
      destroyOnClose
    >
      <Form form={form} layout="vertical" onFinish={handleFinish}>
        <Form.Item
          label="Foto Produk (Maksimal di bawah 1 MB)"
          validateStatus={photoError ? "error" : undefined}
          help={
            photoError ||
            "JPG, PNG, atau WEBP. Kosongkan jika ingin memakai foto default kategori."
          }
          style={{ marginBottom: 18 }}
        >
          <div className="simple-photo-uploader">
            <div className="simple-photo-preview">
              {photoData ? (
                <img src={photoData} alt="Pratinjau produk" />
              ) : (
                <div className="simple-photo-empty">
                  <CameraOutlined />
                  <span>Belum ada foto</span>
                </div>
              )}
            </div>
            <div className="simple-photo-actions">
              <label className="simple-upload-btn">
                <CameraOutlined />
                <span>{photoData ? "Ganti Foto" : "Unggah Foto"}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
              </label>
              {photoData && (
                <Button
                  size="small"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => {
                    setPhotoData("");
                    setPhotoMeta("");
                    setPhotoError("");
                  }}
                >
                  Hapus
                </Button>
              )}
              {photoMeta && <span className="simple-photo-meta">{photoMeta}</span>}
            </div>
          </div>
        </Form.Item>

        <Form.Item
          label="Nama Produk"
          name="name"
          rules={[
            { required: true, message: "Nama produk wajib diisi" },
            { min: 2, message: "Minimal 2 karakter" },
          ]}
        >
          <Input placeholder="Contoh: Kerupuk Udang Arjawinangun" maxLength={150} />
        </Form.Item>

        <Form.Item
          label="Kategori"
          name="category"
          rules={[{ required: true, message: "Pilih kategori produk" }]}
        >
          <Select placeholder="Pilih kategori">
            {CATEGORY_OPTIONS.map((c) => (
              <Select.Option key={c} value={c}>
                {c}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          label="Harga (Rp)"
          name="price"
          rules={[
            { required: true, message: "Harga produk wajib diisi" },
            {
              type: "number",
              min: 500,
              message: "Harga minimal Rp 500",
            },
          ]}
        >
          <InputNumber
            min={500}
            step={1000}
            style={{ width: "100%" }}
            placeholder="Contoh: 25000"
            formatter={(val) =>
              val ? `${val}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ""
            }
            parser={(val) => Number(String(val || "").replace(/\./g, "")) as any}
          />
        </Form.Item>

        <Form.Item
          label="Deskripsi"
          name="description"
          rules={[
            { required: true, message: "Deskripsi produk wajib diisi" },
            { min: 5, message: "Deskripsi minimal 5 karakter" },
          ]}
        >
          <Input.TextArea
            rows={3}
            maxLength={1000}
            placeholder="Tulis keterangan singkat barang (ukuran, rasa, kondisi, dll)..."
          />
        </Form.Item>

        <div className="modal-footer-actions">
          <Button onClick={onClose}>Batal</Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={submitting}
            className="btn-shopee-solid"
          >
            {editingProduct ? <SaveOutlined /> : <PlusOutlined />}
            {editingProduct ? "Simpan Perubahan" : "Simpan Barang"}
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
