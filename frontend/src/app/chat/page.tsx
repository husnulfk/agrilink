"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Send } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { formatRupiah } from "@/lib/api";

export default function ChatPage() {
  const { user } = useAuth();
  const { dark, showSnack } = useTheme();
  const {
    products,
    chats,
    activeChatId,
    setActiveChatId,
    loadThreadMessages,
    sendChatMessage,
  } = useMarketplace();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [mobileRoomOpen, setMobileRoomOpen] = useState(false);

  const isFarmer = user?.role === "FARMER";
  const currentRole: "FARMER" | "BUYER" = isFarmer ? "FARMER" : "BUYER";
  const activeChat = chats.find((c) => c.id === activeChatId) || chats[0];
  const activeThreadId = activeChat?.id;
  const prod =
    products.find((p) => p.slug === activeChat?.slug) || products[0];

  useEffect(() => {
    if (user && activeThreadId) {
      loadThreadMessages(activeThreadId).catch(() => {});
    }
  }, [user, activeThreadId, loadThreadMessages]);

  const quickReplies = isFarmer
    ? [
        "Siap, panen besok jam 04.00 WIB",
        "Stok sudah disortir dan siap kirim",
        "Baik, kuota sudah saya kunci",
      ]
    : [
        "Apakah stok siap kirim besok pagi?",
        "Bisa kirim jam 05.00 WIB?",
        "Mohon pilihkan yang paling segar",
      ];

  const handleSend = async (text: string) => {
    if (!activeChat || !text.trim() || sending) return;
    setSending(true);
    try {
      await sendChatMessage(activeChat.id, currentRole, text);
      setDraft("");
    } catch (err) {
      showSnack(
        err instanceof Error ? err.message : "Gagal mengirim pesan."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell requiredRole="ANY" showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium m-0">
            Pesan {isFarmer ? "dengan Pembeli" : "dengan Petani"}
          </h1>
          <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
            Koordinasi panen, pengiriman, dan timbang aktual
          </div>
        </div>
      </div>

      {activeChat && prod ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Daftar Percakapan (Hidden on mobile when room is open) */}
          <div
            className={`lg:col-span-4 space-y-2 ${
              mobileRoomOpen ? "hidden lg:block" : "block"
            }`}
          >
            <div
              className="text-sm font-medium"
              style={{ color: "var(--m3-ink-sub)" }}
            >
              Daftar Percakapan ({chats.length})
            </div>
            <div className="m3-group">
              {chats.map((ch) => {
                const p = products.find((item) => item.slug === ch.slug) || prod;
                const selected = ch.id === activeChat.id;
                const peerName = isFarmer ? ch.buyerName : ch.farmerName;
                const lastMsg = ch.messages[ch.messages.length - 1];

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveChatId(ch.id);
                      setMobileRoomOpen(true);
                      if (user) {
                        loadThreadMessages(ch.id).catch(() => {});
                      }
                    }}
                    className="m3-group-item w-full text-left border-none cursor-pointer space-y-1.5"
                    style={{
                      backgroundColor: selected
                        ? "var(--m3-primary-container)"
                        : "var(--m3-surface)",
                      color: selected
                        ? "var(--m3-on-primary-container)"
                        : "var(--m3-ink)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-medium truncate">
                        {peerName}
                      </span>
                      <span className="text-xs opacity-75 shrink-0">
                        {lastMsg ? lastMsg.time : ""}
                      </span>
                    </div>
                    <div className="text-xs num opacity-80">
                      {ch.txId} ({p.short})
                    </div>
                    <div className="text-sm opacity-85 truncate">
                      {lastMsg ? lastMsg.text : ""}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ruang Chat Aktif (2-step on mobile, side-by-side on desktop) */}
          <section
            className={`lg:col-span-8 rounded-[28px] overflow-hidden flex-col ${
              mobileRoomOpen ? "flex" : "hidden lg:flex"
            }`}
            style={{
              backgroundColor: "var(--m3-surface)",
              boxShadow: "var(--m3-elev-1)",
            }}
          >
            {/* Header Lawan Bicara */}
            <div
              className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
              style={{ borderBottom: "1px solid var(--m3-divider)" }}
            >
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileRoomOpen(false)}
                  className="lg:hidden android-icon-btn"
                  aria-label="Kembali ke daftar percakapan"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-semibold shrink-0"
                  style={{
                    backgroundColor: "var(--m3-primary-container)",
                    color: "var(--m3-on-primary-container)",
                  }}
                >
                  {(isFarmer ? activeChat.buyerName : activeChat.farmerName)
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <div className="text-base font-medium">
                    {isFarmer ? activeChat.buyerName : activeChat.farmerName}
                  </div>
                  <div
                    className="text-sm"
                    style={{ color: "var(--m3-ink-sub)" }}
                  >
                    {isFarmer ? activeChat.buyerArea : activeChat.farmerArea}
                  </div>
                </div>
              </div>
              <Link
                href={isFarmer ? "/farmer/allocations" : "/buyer/orders"}
                className="m3-btn m3-btn-tonal"
                style={{ minHeight: 40, padding: "0 16px", fontSize: 14 }}
              >
                Lihat Transaksi
              </Link>
            </div>

            {/* Kartu Konteks: Info Produk, Akun Pembeli, dan ID Transaksi */}
            <div
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--m3-surface-low)",
                borderBottom: "1px solid var(--m3-divider)",
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="photo-tile w-14 h-14 rounded-2xl shrink-0"
                  style={{
                    backgroundColor: dark ? prod.bgDark : prod.bg,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
                  <img src={prod.img} alt={prod.name} />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-medium truncate">
                    {prod.name} ({activeChat.qtyKg} kg)
                  </div>
                  <div
                    className="num text-sm font-semibold"
                    style={{ color: "var(--m3-primary)" }}
                  >
                    {formatRupiah(prod.price)}/kg (
                    {formatRupiah(prod.price * activeChat.qtyKg)})
                  </div>
                </div>
              </div>
              <div className="text-sm sm:text-right space-y-0.5 shrink-0">
                <div>
                  <span style={{ color: "var(--m3-ink-sub)" }}>ID Transaksi:</span>{" "}
                  <strong className="num">{activeChat.txId}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--m3-ink-sub)" }}>Akun Pembeli:</span>{" "}
                  <strong>{activeChat.buyerName}</strong> ({activeChat.buyerId})
                </div>
              </div>
            </div>

            {/* Daftar Pesan */}
            <div className="p-4 sm:p-5 space-y-3 min-h-[260px] max-h-[400px] overflow-y-auto">
              {activeChat.messages.map((m, idx) => {
                const mine = m.from === currentRole;
                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                  >
                    <div
                      className="max-w-[82%] px-4 py-3 text-base leading-relaxed"
                      style={{
                        backgroundColor: mine
                          ? "var(--m3-primary-container)"
                          : "var(--m3-surface-low)",
                        color: mine
                          ? "var(--m3-on-primary-container)"
                          : "var(--m3-ink)",
                        borderRadius: mine
                          ? "20px 20px 6px 20px"
                          : "20px 20px 20px 6px",
                      }}
                    >
                      {m.text}
                    </div>
                    <span
                      className="text-xs mt-1 px-1"
                      style={{ color: "var(--m3-ink-muted)" }}
                    >
                      {mine
                        ? "Anda"
                        : isFarmer
                        ? activeChat.buyerName
                        : activeChat.farmerName}{" "}
                      ({m.time})
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Balasan Cepat + Input Kirim */}
            <div
              className="p-4 space-y-3"
              style={{ borderTop: "1px solid var(--m3-divider)" }}
            >
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {quickReplies.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="m3-chip"
                    style={{ minHeight: 40, fontSize: 14 }}
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend(draft);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Tulis pesan..."
                  aria-label="Tulis pesan"
                  className="m3-input flex-1"
                  style={{ borderRadius: 9999 }}
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="m3-btn m3-btn-filled"
                  aria-label="Kirim pesan"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{sending ? "Mengirim..." : "Kirim"}</span>
                </button>
              </form>
            </div>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}
