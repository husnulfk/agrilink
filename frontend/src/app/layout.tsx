import type { Metadata } from "next";
import {
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Roboto_Flex,
  Space_Grotesk,
} from "next/font/google";
import { AIAssistantProvider } from "@/context/AIAssistantContext";
import { AuthProvider } from "@/context/AuthContext";
import { MarketplaceProvider } from "@/context/MarketplaceContext";
import { ThemeProvider } from "@/context/ThemeContext";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display-next",
  display: "swap",
});

const robotoFlex = Roboto_Flex({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body-next",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-intro-next",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AgriLink Jabar — Pasar Panen & Pasokan Hortikultura Jawa Barat",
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
      data-theme="light"
      data-palette="agrilink"
      className={`${plusJakartaSans.variable} ${robotoFlex.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable} m3-light`}
    >
      <body className={`${robotoFlex.className} antialiased`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:px-4 focus:py-3 focus:text-base focus:font-semibold focus:shadow-lg"
          style={{
            backgroundColor: "var(--md-sys-color-primary)",
            color: "var(--md-sys-color-on-primary)",
          }}
        >
          Lewati ke konten utama
        </a>
        <ThemeProvider>
          <AuthProvider>
            <MarketplaceProvider>
              <AIAssistantProvider>{children}</AIAssistantProvider>
            </MarketplaceProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
