import type { Metadata } from "next";
import { JetBrains_Mono, Roboto } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { MarketplaceProvider } from "@/context/MarketplaceContext";
import { ThemeProvider } from "@/context/ThemeContext";
import "./globals.css";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-roboto",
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
      className={`${roboto.variable} ${jetbrainsMono.variable} m3-light`}
    >
      <body className={`${roboto.className} antialiased`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:px-4 focus:py-3 focus:text-base focus:font-medium focus:shadow-lg"
          style={{
            backgroundColor: "var(--m3-primary)",
            color: "var(--m3-on-primary)",
          }}
        >
          Lewati ke konten utama
        </a>
        <ThemeProvider>
          <AuthProvider>
            <MarketplaceProvider>{children}</MarketplaceProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
