import type { Metadata } from "next";
import { GrassrootsPublicDashboard } from "@/components/public/GrassrootsPublicDashboard";

export const metadata: Metadata = {
  title: "Bảng theo dõi công khai 20 thôn, buôn — Xã Ea Súp",
  description:
    "Bảng theo dõi công khai hoạt động của Ban Công tác Mặt trận và các đoàn thể tại 20 thôn, buôn xã Ea Súp.",
};

export default function PublicGrassrootsPage() {
  return <GrassrootsPublicDashboard />;
}
