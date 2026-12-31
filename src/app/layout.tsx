import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.AUTH_URL ?? "https://congviec.easupso.com"
  ),
  title: "Quản lý Công việc & KPI — UBMTTQ xã Ea Súp",
  description:
    "Hệ thống quản lý công việc và đánh giá KPI — Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "KPI Mặt trận xã Ea Súp",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/mttq-logo.png",
    shortcut: "/mttq-logo.png",
    apple: "/mttq-logo.png",
  },
  openGraph: {
    title: "Quản lý Công việc & KPI — UBMTTQ xã Ea Súp",
    description:
      "Hệ thống quản lý công việc và đánh giá KPI — Ủy ban MTTQ và các đoàn thể xã Ea Súp",
    images: [
      {
        url: "/mttq-logo.png",
        width: 512,
        height: 512,
        alt: "Logo Mặt trận Tổ quốc Việt Nam",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#B91C1C",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-surface-warm text-stone-900 antialiased">
        {children}
      </body>
    </html>
  );
}
