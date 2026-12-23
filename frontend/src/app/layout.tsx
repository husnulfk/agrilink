import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AgriLink Jabar: Pasar Panen & Pasokan Hortikultura Jawa Barat",
  description:
    "Platform jual panen langsung dari petani ke restoran dan UMKM Jawa Barat dengan acuan harga resmi Open Data Jabar dan pembagian hasil sesuai berat aktual.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body
        className={`${plusJakarta.className} agri-app antialiased bg-[#F3F5F1] text-[#112416] selection:bg-[#C8F2C1] selection:text-[#0D2914]`}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-[#0D2914] focus:px-4 focus:py-3 focus:text-base focus:font-bold focus:text-white focus:shadow-lg"
        >
          Lewati ke konten utama
        </a>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
