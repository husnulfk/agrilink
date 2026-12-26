import { formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { BuyerOrderDetail } from "@/types/api";

export function downloadOrderCsvFallback(
  order: BuyerOrderDetail,
  buyerName: string,
  weights: Record<string, number>,
  liveTotalWeight: number,
  liveTotalValue: number,
  filename: string
) {
  const esc = (val: string | number) => `"${String(val).replaceAll('"', '""')}"`;
  const rows: (string | number)[][] = [
    ["NOTA RESMI AGRILINK JABAR"],
    ["No. Nota", order.invoice_number],
    ["Pembeli", buyerName],
    ["Komoditas", order.commodity],
    ["Asal Panen", order.origin_area],
    ["Tanggal Pengiriman", formatDateIndo(order.delivery_date)],
    ["Status Pesanan", order.order_status],
    ["Harga Satuan (Rp/kg)", order.agreed_price_per_kg],
    ["Biaya Layanan (Rp)", 0],
    ["Total Berat Aktual (kg)", liveTotalWeight],
    ["Total Pembayaran (Rp)", liveTotalValue],
    [],
    ["Petani", "Kuota Kontrak (kg)", "Berat Aktual (kg)", "Porsi (%)", "Nominal Pembayaran (Rp)"],
    ...order.allocations.map((al) => {
      const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
      const share = liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0.0";
      return [al.farmer_alias, al.allocated_kg, w, `${share}%`, w * order.agreed_price_per_kg];
    }),
  ];

  const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function printOrderReceipt(
  order: BuyerOrderDetail,
  buyerName: string,
  weights: Record<string, number>,
  liveTotalWeight: number,
  shippingCost: number,
  grandTotal: number
): boolean {
  const win = window.open("", "_blank", "width=900,height=720");
  if (!win) return false;

  const allocRows = order.allocations
    .map((al) => {
      const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
      const share = liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0.0";
      return `<tr><td>${al.farmer_alias}</td><td style="text-align:right">${al.allocated_kg} kg</td><td style="text-align:right"><strong>${w} kg</strong></td><td style="text-align:right">${share}%</td><td style="text-align:right"><strong>${formatRupiah(w * order.agreed_price_per_kg)}</strong></td></tr>`;
    })
    .join("");

  win.document.write(`<!DOCTYPE html>
<html lang="id"><head><meta charset="UTF-8" /><title>Nota ${order.invoice_number} | AgriLink Jabar</title>
<style>
  body { font-family: 'Roboto','Segoe UI',Arial,sans-serif; color:#191C19; margin:36px; }
  .header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #146C2E; padding-bottom:16px; margin-bottom:24px; }
  .brand { font-size:24px; font-weight:700; color:#146C2E; }
  table { width:100%; border-collapse:collapse; margin-top:12px; font-size:14px; }
  th { background:#146C2E; color:#fff; padding:10px 12px; text-align:left; }
  td { border-bottom:1px solid #DCE3DB; padding:10px 12px; }
  .total-box { margin-top:22px; margin-left:auto; width:340px; background:#146C2E; color:#fff; border-radius:16px; padding:16px 20px; }
  .total-row { display:flex; justify-content:space-between; font-size:14px; margin-bottom:6px; color:#C4EED0; }
  .total-grand { display:flex; justify-content:space-between; font-size:18px; font-weight:700; color:#fff; border-top:1px solid rgba(255,255,255,.22); padding-top:10px; margin-top:10px; }
</style></head>
<body>
  <div class="header"><div><div class="brand">AgriLink Jabar</div><div>Nota Resmi Transaksi Panen</div></div><div style="text-align:right"><strong>${order.invoice_number}</strong><br />${formatDateIndo(order.delivery_date)}</div></div>
  <div><strong>Pembeli:</strong> ${buyerName} | <strong>Komoditas:</strong> ${order.commodity} (${liveTotalWeight} kg)</div>
  <table><thead><tr><th>Petani</th><th style="text-align:right">Kuota</th><th style="text-align:right">Aktual</th><th style="text-align:right">Porsi</th><th style="text-align:right">Pembayaran</th></tr></thead><tbody>${allocRows}</tbody></table>
  <div class="total-box">
    <div class="total-row"><span>Biaya Layanan</span><strong>Rp0</strong></div>
    <div class="total-row"><span>Ongkos Kirim</span><strong>${shippingCost ? formatRupiah(shippingCost) : "Konfirmasi Armada"}</strong></div>
    <div class="total-grand"><span>Total Tagihan</span><span>${formatRupiah(grandTotal)}</span></div>
  </div>
</body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
  return true;
}
