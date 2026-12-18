import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "AgriLink Jabar — Rantai Pasok & Agregasi Hortikultura B2B Berbasis AI",
  description:
    "Platform Smart Pooling hortikultura Jawa Barat dengan validasi harga Open Data Jabar dan pembagian hasil proporsional berdasarkan berat aktual.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${inter.variable}`}>
      <body className="antialiased bg-[#F2F4EF] text-[#192E22]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}