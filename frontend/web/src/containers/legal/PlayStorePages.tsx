import { FC, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useHistory } from "react-router-dom";
import { Alert, Button, Card, Modal, PageHeader, Result, message } from "antd";
import { DeleteOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import * as API from "../../services/api";
import { useAuth } from "../../hooks";
import { useFirebase } from "../../components/FirebaseProvider";
import {
  clearAdminState,
  clearCart,
  clearOrders,
  clearUserProfile,
  logoutUser,
} from "../../store/actions/actions";
import { getCustomError } from "../../utils/api-helper";

export const PrivacyPolicy: FC = () => {
  const history = useHistory();
  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Kebijakan Privasi"
          subTitle="Pasar Arjawinangun — Katalog Jual-Beli & Layanan Jasa"
        />
        <Card>
          <p>
            Terakhir diperbarui: <strong>21 Desember 2026</strong>. Pasar Arjawinangun adalah
            aplikasi <strong>katalog jual-beli lokal dan layanan jasa warga</strong> di wilayah
            Arjawinangun, Kab. Cirebon. Aplikasi <strong>tidak memproses, menyimpan saldo, atau menahan
            dana pembayaran daring</strong>; seluruh transaksi dilakukan secara langsung (COD/tunai).
          </p>

          <h3>1. Data yang Kami Kumpulkan</h3>
          <ul>
            <li>Informasi akun dasar: nama, alamat email atau nomor WhatsApp/HP untuk masuk &amp; verifikasi OTP.</li>
            <li>Data toko/layanan (bila Anda mendaftar sebagai Pedagang, Kurir Lokal, atau Penyedia Jasa): nama usaha, kategori, alamat kios, dan nomor WhatsApp kontak.</li>
            <li>Data operasional pesanan katalog, booking jasa, percakapan chat, dan masukan di Kotak Saran.</li>
          </ul>

          <h3>2. Penggunaan Data</h3>
          <p>
            Data digunakan semata-mata untuk menampilkan katalog barang &amp; jasa, memudahkan komunikasi
            melalui Chat/WhatsApp antar warga, koordinasi pengantaran kurir lokal, serta peningkatan kualitas
            dan keamanan layanan. Kami tidak menjual data pribadi pengguna kepada pihak ketiga.
          </p>

          <h3>3. Keamanan &amp; Penyimpanan</h3>
          <p>
            Kata sandi disimpan dalam bentuk terenkripsi (hash), kunci layanan eksternal hanya dikelola di
            sisi server, dan verifikasi OTP dikirim melalui kanal pilihan Anda (WhatsApp/SMS/Email).
            Struktur data menggunakan Firebase Firestore &amp; Firebase Authentication dengan fallback
            penyimpanan lokal otomatis bila mode offline atau kunci Firebase belum diisi.
          </p>

          <h3>4. Hak Pengguna &amp; Penghapusan Akun</h3>
          <p>
            Anda berhak memperbarui profil atau menghapus akun beserta data pribadi kapan saja melalui
            halaman <Link to="/hapus-akun">Hapus Akun &amp; Data</Link>.
          </p>

          <h3>5. Kontak Pengelola</h3>
          <p>
            Pertanyaan privasi, keluhan, atau laporan konten dapat disampaikan melalui{" "}
            <Link to="/kotak-saran">Kotak Saran &amp; Laporan</Link> di dalam aplikasi.
          </p>
        </Card>
      </div>
    </div>
  );
};

export const TermsOfService: FC = () => {
  const history = useHistory();
  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Syarat & Ketentuan"
          subTitle="Aturan penggunaan katalog jual-beli & layanan jasa Pasar Arjawinangun"
        />
        <Card>
          <h3>1. Peran Platform</h3>
          <p>
            Pasar Arjawinangun berfungsi sebagai <strong>katalog informasi jual-beli lokal dan layanan jasa</strong>.
            Aplikasi tidak menyediakan layanan payment gateway, escrow, maupun dompet digital.
            Kesepakatan harga, jadwal, dan pembayaran dilakukan langsung (COD/tunai) antara pembeli,
            pedagang, kurir lokal, dan penyedia jasa.
          </p>

          <h3>2. Aturan Penyedia Jasa &amp; Toko</h3>
          <ul>
            <li>Setiap penyedia jasa hanya dapat mendaftarkan <strong>1 kategori keahlian utama</strong> agar katalog tetap rapi dan akurat.</li>
            <li>Pedagang wajib memilih jenis toko yang sesuai (UMKM Lokal, Elektronik, Kuliner, Fashion, atau Jastip).</li>
            <li>Status <strong>Toko Mall</strong> hanya diberikan setelah diverifikasi oleh Admin Pasar Arjawinangun.</li>
          </ul>

          <h3>3. Konten Buatan Pengguna (UGC) &amp; Larangan</h3>
          <p>
            Pengguna dilarang mengunggah barang terlarang, informasi menyesatkan, penipuan, ujaran kebencian,
            atau tautan berbahaya. Admin berhak menyembunyikan konten atau menonaktifkan akun yang melanggar.
            Warga dapat melaporkan pelanggaran kapan saja melalui <Link to="/kotak-saran">Kotak Saran &amp; Laporan</Link>.
          </p>

          <h3>4. Tanggung Jawab</h3>
          <p>
            Setiap pihak bertanggung jawab atas keakuratan informasi barang/jasa, kualitas pekerjaan, dan
            transaksi COD masing-masing. Pengelola siap membantu mediasi awal bila terdapat keluhan di dalam aplikasi.
          </p>
        </Card>
      </div>
    </div>
  );
};

export const AccountDeletion: FC = () => {
  const history = useHistory();
  const dispatch = useDispatch();
  const { authState } = useAuth();
  const firebase = useFirebase();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await API.deleteMyAccountApi();
      if (firebase.firebaseUser) {
        await firebase.deleteFirebaseAccount().catch(() => undefined);
      }
      dispatch(clearUserProfile());
      dispatch(clearCart());
      dispatch(clearOrders());
      dispatch(clearAdminState());
      dispatch(logoutUser());
      setConfirmOpen(false);
      setDeleted(true);
      message.success("Akun Anda telah berhasil dihapus.");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Hapus Akun & Data"
          subTitle="Sesuai standar keamanan & privasi pengguna Pasar Arjawinangun"
        />

        {deleted ? (
          <Card>
            <Result
              status="success"
              title="Akun & Data Pribadi Telah Dihapus"
              subTitle="Terima kasih pernah menggunakan Pasar Arjawinangun. Anda selalu dapat mendaftar kembali kapan saja."
              extra={
                <Button type="primary" className="btn-shopee-solid" onClick={() => history.push("/")}>
                  Kembali ke Beranda
                </Button>
              }
            />
          </Card>
        ) : (
          <Card>
            <Alert
              type="warning"
              showIcon
              icon={<SafetyCertificateOutlined />}
              style={{ marginBottom: 16 }}
              message="Informasi Penghapusan Akun Permanen"
              description="Saat akun dihapus, profil pengguna, wishlist/favorit, poin, dan notifikasi pribadi Anda akan dihapus secara permanen dari aplikasi Pasar Arjawinangun. Riwayat transaksi katalog yang sudah selesai dapat tetap disimpan secara anonim untuk arsip administrasi."
            />

            {authState.auth ? (
              <div>
                <p>
                  Anda sedang masuk sebagai <strong>{authState.auth.name}</strong> (
                  {authState.auth.email}).
                </p>
                <Button
                  type="primary"
                  danger
                  size="large"
                  icon={<DeleteOutlined />}
                  onClick={() => setConfirmOpen(true)}
                >
                  Hapus Akun Saya Secara Permanen
                </Button>
              </div>
            ) : (
              <div>
                <p>
                  Untuk menghapus akun Anda secara langsung, silakan masuk terlebih dahulu atau ajukan
                  permintaan melalui Kotak Saran dengan mencantumkan email/nomor HP terdaftar.
                </p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Button type="primary" className="btn-shopee-solid" onClick={() => history.push("/login")}>
                    Masuk ke Akun
                  </Button>
                  <Button onClick={() => history.push("/kotak-saran")}>
                    Ajukan lewat Kotak Saran
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}

        <Modal
          title="Konfirmasi Hapus Akun Permanen"
          visible={confirmOpen}
          onCancel={() => setConfirmOpen(false)}
          onOk={handleConfirmDelete}
          okText="Ya, Hapus Akun"
          okButtonProps={{ danger: true, loading: deleting }}
          cancelText="Batal"
        >
          <p>
            Apakah Anda yakin ingin menghapus akun <strong>{authState.auth?.name}</strong>? Tindakan
            ini tidak dapat dibatalkan.
          </p>
        </Modal>
      </div>
    </div>
  );
};
