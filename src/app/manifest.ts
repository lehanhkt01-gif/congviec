import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KPI Mặt trận xã Ea Súp",
    short_name: "KPI MTTQ Ea Súp",
    description:
      "Hệ thống quản lý công việc và đánh giá KPI — Cơ quan Ủy ban MTTQ Việt Nam xã Ea Súp",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F6",
    theme_color: "#B91C1C",
    lang: "vi",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/mttq-logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
