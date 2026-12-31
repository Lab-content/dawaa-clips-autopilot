import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Amiri, Readex_Pro } from "next/font/google";

const readex = Readex_Pro({ subsets: ["latin", "arabic"], variable: "--readex" });
const amiri = Amiri({ subsets: ["arabic"], weight: "700", variable: "--amiri", preload: false });
export const metadata: Metadata = { title: "Athar", description: "From a link to a published clip", manifest: "/manifest.webmanifest", appleWebApp: { capable: true, title: "Athar", statusBarStyle: "default" }, robots: { index: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#d6f24a", colorScheme: "light" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${readex.variable} ${amiri.variable}`}><body>{children}</body></html>;
}
