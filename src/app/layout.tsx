import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Quản lý Công việc & KPI — UBMTTQ xã Ea Súp",
  description:
    "Hệ thống quản lý công việc và đánh giá KPI — Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp (A15.131.04)",
  manifest: "/manifest.json",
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
