import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "leaflet/dist/leaflet.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Namma Civic Connect | Bengaluru & Kalaburagi",
  description:
    "Report neighborhood issues, support local fixes and track progress in Bengaluru (Bangalore) and Kalaburagi (Gulbarga), Karnataka.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
