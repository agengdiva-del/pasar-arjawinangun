import { FC, useEffect, useState } from "react";
import { useHistory, useLocation } from "react-router-dom";
import {
  Button,
  Card,
  Empty,
  Input,
  InputNumber,
  List,
  PageHeader,
  Tabs,
  Tag,
  message,
} from "antd";
import { BellOutlined, MessageOutlined, SendOutlined } from "@ant-design/icons";
import * as API from "../../services/api";
import { useAuth } from "../../hooks";
import { formatRupiah } from "../../utils/format";
import { getCustomError } from "../../utils/api-helper";

const { TabPane } = Tabs;

export const MessagesNotifications: FC = () => {
  const history = useHistory();
  const location = useLocation();
  const { authState } = useAuth();

  const params = new URLSearchParams(location.search);
  const initialTab = params.get("tab") || "chat";
  const targetShopId = params.get("shop") || "";
  const targetShopName = params.get("shopName") || "";

  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [text, setText] = useState("");
  const [offerPrice, setOfferPrice] = useState<number | null>(null);
  const [notifs, setNotifs] = useState<any[]>([]);

  const loadData = () => {
    if (!authState.auth) return;
    API.fetchConversations()
      .then((res: any) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        setConversations(list);
        if (!selectedId && list.length > 0) setSelectedId(list[0]._id);
      })
      .catch(() => {});
    API.fetchNotifications()
      .then((res: any) => setNotifs(Array.isArray(res?.data) ? res.data : []))
      .catch(() => {});
  };

  useEffect(() => {
    if (!authState.auth) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authState.auth]);

  if (!authState.auth) {
    return (
      <div className="page-shell">
        <div className="marketplace-section seller-guest-box">
          <MessageOutlined style={{ fontSize: 40, color: "#e91e63" }} />
          <h2>Chat &amp; Notifikasi Pasar Arjawinangun</h2>
          <p>Silakan masuk untuk mulai chat/nego dengan pedagang dan melihat notifikasi pesanan.</p>
          <Button type="primary" className="btn-shopee-solid" onClick={() => history.push("/login")}>
            Masuk ke Akun
          </Button>
        </div>
      </div>
    );
  }

  const activeConv = conversations.find((c) => c._id === selectedId);

  const handleSend = async () => {
    if (!text.trim()) return;
    try {
      const res = await API.sendChatMessageApi({
        conversationId: activeConv?._id,
        shopId: activeConv?.shopId || targetShopId || "shop-01",
        shopName: activeConv?.shopName || targetShopName || "Toko Pasar Arjawinangun",
        text: text.trim(),
        offerPrice: offerPrice && offerPrice > 0 ? offerPrice : undefined,
      });
      setText("");
      setOfferPrice(null);
      setSelectedId(res.data._id);
      loadData();
      message.success("Pesan terkirim!");
    } catch (err: any) {
      message.error(getCustomError(err).message);
    }
  };

  const handleMarkAllRead = async () => {
    await API.markNotificationsReadApi().catch(() => {});
    setNotifs((prev) => prev.map((n) => ({ ...n, isRead: true })));
    message.success("Semua notifikasi ditandai sudah dibaca.");
  };

  return (
    <div className="page-shell">
      <div className="marketplace-section">
        <PageHeader
          style={{ padding: "0 0 12px" }}
          onBack={() => history.goBack()}
          title="Chat, Nego & Notifikasi"
          subTitle="Pasar Arjawinangun"
        />
        <Tabs defaultActiveKey={initialTab}>
          <TabPane
            tab={
              <span>
                <MessageOutlined /> Chat / Nego ({conversations.length})
              </span>
            }
            key="chat"
          >
            <div style={{ display: "grid", gridTemplateColumns: "260px 1fr", gap: 14 }}>
              <Card size="small" title="Percakapan">
                {conversations.length === 0 ? (
                  <Empty description="Belum ada chat" />
                ) : (
                  <List
                    dataSource={conversations}
                    renderItem={(c: any) => (
                      <List.Item
                        style={{
                          cursor: "pointer",
                          background: c._id === selectedId ? "#fff0f5" : "transparent",
                          padding: "8px 10px",
                          borderRadius: 6,
                        }}
                        onClick={() => setSelectedId(c._id)}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{c.shopName}</div>
                          <div style={{ fontSize: 11.5, color: "#777" }}>{c.buyerName}</div>
                        </div>
                      </List.Item>
                    )}
                  />
                )}
              </Card>
              <Card
                size="small"
                title={
                  activeConv?.shopName ||
                  targetShopName ||
                  "Pesan Baru ke Pedagang"
                }
              >
                <div style={{ minHeight: 180, maxHeight: 320, overflowY: "auto", marginBottom: 12 }}>
                  {(activeConv?.messages || []).length === 0 ? (
                    <Empty description="Mulai sapa pedagang atau ajukan penawaran nego." />
                  ) : (
                    activeConv.messages.map((m: any) => {
                      const isMine = m.senderId === authState.auth?._id;
                      return (
                        <div
                          key={m._id}
                          style={{
                            textAlign: isMine ? "right" : "left",
                            marginBottom: 8,
                          }}
                        >
                          <div
                            style={{
                              display: "inline-block",
                              background: isMine ? "#fce4ec" : "#f5f5f5",
                              border: `1px solid ${isMine ? "#f8bbd0" : "#e5e5e5"}`,
                              padding: "6px 10px",
                              borderRadius: 8,
                              maxWidth: "80%",
                              textAlign: "left",
                            }}
                          >
                            <div style={{ fontSize: 11, color: "#777" }}>{m.senderName}</div>
                            <div style={{ fontSize: 13 }}>{m.text}</div>
                            {m.offerPrice && (
                              <Tag color="magenta" style={{ marginTop: 4 }}>
                                Penawaran Nego: {formatRupiah(m.offerPrice)}
                              </Tag>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Input
                    style={{ flex: 1, minWidth: 180 }}
                    placeholder="Tulis pesan atau pertanyaan stok..."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onPressEnter={handleSend}
                  />
                  <InputNumber
                    placeholder="Nego Rp (opsional)"
                    min={1000}
                    step={5000}
                    style={{ width: 150 }}
                    value={offerPrice ?? undefined}
                    onChange={(val) => setOfferPrice(val ? Number(val) : null)}
                  />
                  <Button
                    type="primary"
                    className="btn-shopee-solid"
                    icon={<SendOutlined />}
                    onClick={handleSend}
                  >
                    Kirim
                  </Button>
                </div>
              </Card>
            </div>
          </TabPane>

          <TabPane
            tab={
              <span>
                <BellOutlined /> Notifikasi ({notifs.filter((n) => !n.isRead).length} baru)
              </span>
            }
            key="notifikasi"
          >
            <div style={{ marginBottom: 10, textAlign: "right" }}>
              <Button size="small" onClick={handleMarkAllRead}>
                Tandai Semua Dibaca
              </Button>
            </div>
            <List
              bordered
              dataSource={notifs}
              locale={{ emptyText: "Belum ada notifikasi." }}
              renderItem={(n: any) => (
                <List.Item style={{ background: n.isRead ? "#fff" : "#fff0f5" }}>
                  <List.Item.Meta
                    title={
                      <span>
                        {!n.isRead && <Tag color="magenta">BARU</Tag>} {n.title}
                      </span>
                    }
                    description={n.body}
                  />
                </List.Item>
              )}
            />
          </TabPane>
        </Tabs>
      </div>
    </div>
  );
};
