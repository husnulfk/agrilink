"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Search, Send, X } from "lucide-react";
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
  const [chatSearch, setChatSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [mobileRoomOpen, setMobileRoomOpen] = useState(false);

  const isFarmer = user?.role === "FARMER";
  const currentRole: "FARMER" | "BUYER" = isFarmer ? "FARMER" : "BUYER";

  const filteredChats = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((ch) => {
      const p = products.find((item) => item.slug === ch.slug);
      const haystack = [
        ch.farmerName,
        ch.buyerName,
        ch.farmerArea,
        ch.buyerArea,
        ch.txId,
        p?.name,
        p?.short,
        ...ch.messages.map((m) => m.text),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [chats, chatSearch, products]);

  const activeChat =
    filteredChats.find((c) => c.id === activeChatId) ||
    filteredChats[0] ||
    chats.find((c) => c.id === activeChatId) ||
    chats[0];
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
    <AppShell
      requiredRole="ANY"
      showTopBar={!isFarmer}
      contextualSearch={
        isFarmer
          ? undefined
          : {
              value: chatSearch,
              onChange: setChatSearch,
              placeholder: "Cari nama petani, komoditas, atau pesan...",
              ariaLabel: "Cari percakapan",
            }
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="m3-page-title">
            Pesan {isFarmer ? "dengan Pembeli" : "dengan Petani"}
          </h1>
          <p className="m3-page-subtitle">
            Ngobrol langsung soal panen, pengiriman, dan timbangan
          </p>
        </div>

        {isFarmer ? (
          <form
            onSubmit={(e) => e.preventDefault()}
            role="search"
            className="m3-search-bar h-11 w-full sm:w-[340px] shrink-0"
          >
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder="Cari nama pembeli, komoditas, atau pesan..."
              aria-label="Cari percakapan"
              className="bg-transparent border-none text-sm flex-1 min-w-0 outline-none"
              style={{ color: "var(--md-sys-color-on-surface)" }}
            />
            {chatSearch.trim() ? (
              <button
                type="button"
                onClick={() => setChatSearch("")}
                aria-label="Hapus pencarian"
                className="w-8 h-8 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer shrink-0"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
          </form>
        ) : null}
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
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Daftar Percakapan ({filteredChats.length})
            </div>
            {filteredChats.length === 0 ? (
              <div className="tonal-card py-8 text-center space-y-2.5">
                <div className="font-display text-sm font-bold">
                  Percakapan tidak ditemukan
                </div>
                <button
                  type="button"
                  onClick={() => setChatSearch("")}
                  className="m3-btn m3-btn-tonal m3-btn-sm"
                >
                  Reset Pencarian
                </button>
              </div>
            ) : (
            <div className="m3-group">
              {filteredChats.map((ch) => {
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
                        ? "var(--md-sys-color-secondary-container)"
                        : "var(--md-sys-color-surface-container-low)",
                      color: selected
                        ? "var(--md-sys-color-on-secondary-container)"
                        : "var(--md-sys-color-on-surface)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold truncate">
                        {peerName}
                      </span>
                      <span className="text-xs opacity-75 shrink-0">
                        {lastMsg ? lastMsg.time : ""}
                      </span>
                    </div>
                    <div className="text-xs num opacity-80">
                      {ch.txId} ({p.short})
                    </div>
                    <div className="text-xs opacity-85 truncate">
                      {lastMsg ? lastMsg.text : ""}
                    </div>
                  </button>
                );
              })}
            </div>
            )}
          </div>

          {/* Ruang Chat Aktif (2-step on mobile, side-by-side on desktop) */}
          <section
            key={activeChat.id}
            className={`m3-view-enter lg:col-span-8 rounded-[24px] overflow-hidden flex-col ${
              mobileRoomOpen ? "flex" : "hidden lg:flex"
            }`}
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-low)",
            }}
          >
            {/* Header Lawan Bicara */}
            <div
              className="p-4 flex flex-wrap items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container)",
              }}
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
                  className="w-11 h-11 rounded-[14px] flex items-center justify-center font-display text-sm font-extrabold shrink-0"
                  style={{
                    backgroundColor: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  {(isFarmer ? activeChat.buyerName : activeChat.farmerName)
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div>
                  <div className="font-display text-sm font-bold">
                    {isFarmer ? activeChat.buyerName : activeChat.farmerName}
                  </div>
                  <div
                    className="text-xs"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    {isFarmer ? activeChat.buyerArea : activeChat.farmerArea}
                  </div>
                </div>
              </div>
              <Link
                href={isFarmer ? "/farmer/allocations" : "/buyer/orders"}
                className="m3-btn m3-btn-tonal m3-btn-sm"
              >
                Lihat Transaksi
              </Link>
            </div>

            {/* Kartu Konteks: Info Produk, Akun Pembeli, dan ID Transaksi */}
            <div
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-low)",
                borderBottom:
                  "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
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
                  <div className="font-display text-sm font-bold truncate">
                    {prod.name} ({activeChat.qtyKg} kg)
                  </div>
                  <div
                    className="font-display num text-sm font-extrabold"
                    style={{ color: "var(--md-sys-color-primary)" }}
                  >
                    {formatRupiah(prod.price)}/kg (
                    {formatRupiah(prod.price * activeChat.qtyKg)})
                  </div>
                </div>
              </div>
              <div className="text-xs sm:text-right space-y-0.5 shrink-0">
                <div>
                  <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                    ID Transaksi:
                  </span>{" "}
                  <strong className="num">{activeChat.txId}</strong>
                </div>
                <div>
                  <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                    Akun Pembeli:
                  </span>{" "}
                  <strong>{activeChat.buyerName}</strong> ({activeChat.buyerId})
                </div>
              </div>
            </div>

            {/* Daftar Pesan */}
            <div className="p-4 sm:p-5 space-y-3 min-h-[260px] max-h-[420px] overflow-y-auto">
              {activeChat.messages.map((m, idx) => {
                const mine = m.from === currentRole;
                return (
                  <div
                    key={idx}
                    className={`m3-bubble-enter flex flex-col ${mine ? "items-end" : "items-start"}`}
                    style={{
                      transformOrigin: mine ? "right bottom" : "left bottom",
                      animationDelay: `${Math.min(idx, 6) * 35}ms`,
                    }}
                  >
                    <div
                      className="max-w-[82%] px-4 py-2.5 text-sm leading-relaxed"
                      style={{
                        backgroundColor: mine
                          ? "var(--md-sys-color-primary)"
                          : "var(--md-sys-color-surface-container-high)",
                        color: mine
                          ? "var(--md-sys-color-on-primary)"
                          : "var(--md-sys-color-on-surface)",
                        borderRadius: mine
                          ? "22px 22px 6px 22px"
                          : "22px 22px 22px 6px",
                      }}
                    >
                      {m.text}
                    </div>
                    <span
                      className="text-[11px] mt-1 px-1"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
            <div className="p-3.5 space-y-2.5">
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {quickReplies.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    className="m3-chip"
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
                  className="flex-1 h-12 rounded-full border-none px-4.5 text-sm outline-none"
                  style={{
                    backgroundColor:
                      "var(--md-sys-color-surface-container-highest)",
                    color: "var(--md-sys-color-on-surface)",
                  }}
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="m3-btn m3-btn-filled w-12 h-12 p-0 rounded-[16px] shrink-0"
                  aria-label="Kirim pesan"
                >
                  <Send className="w-5 h-5" aria-hidden="true" />
                </button>
              </form>
            </div>
          </section>
        </div>
      ) : null}
    </AppShell>
  );
}
