import type { Metadata, Viewport } from "next";
import { Frank_Ruhl_Libre, Heebo } from "next/font/google";
import "./globals.css";

const frank = Frank_Ruhl_Libre({ subsets: ["hebrew", "latin"], weight: ["300", "400"], variable: "--font-frank" });
const heebo = Heebo({ subsets: ["hebrew", "latin"], weight: ["200", "300", "400", "500"], variable: "--font-heebo" });

export const metadata: Metadata = {
  title: "ברק ליור הפקות",
  description: "ניהול אירועים במקום אחד",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#FAF7F2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={`${frank.variable} ${heebo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
