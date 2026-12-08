import type { MetadataRoute } from "next";
import { meta } from "@/content/en/meta";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: meta.app.name,
    short_name: meta.app.shortName,
    description: meta.root.description,
    start_url: "/",
    display: "standalone",
    background_color: "#f3f0e8",
    theme_color: "#f3f0e8",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
