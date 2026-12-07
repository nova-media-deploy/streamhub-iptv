import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { dirOf, type Lang } from "@/lib/i18n";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  title: "StreamHub IPTV - بث مباشر وأفلام مجاناً",
  description:
    "StreamHub IPTV: free live TV, open-licensed movies and series, fixtures and official free streams. بث مباشر وأفلام مفتوحة الترخيص.",
};

export const viewport: Viewport = {
  themeColor: "#05060a",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;

  return (
    <html lang={lang} dir={dirOf(lang)} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <Header lang={lang} />
        <main className="min-h-[70vh]">{children}</main>
        <Footer lang={lang} />
      </body>
    </html>
  );
}
