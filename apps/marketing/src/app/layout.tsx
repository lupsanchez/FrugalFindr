import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://frugalfindr.com"),
  title: {
    default: "FrugalFindr — Yard Sales & Thrift Near You",
    template: "%s | FrugalFindr",
  },
  description:
    "Discover today's yard sales and thrift shops near you. Post sales with privacy-first location sharing — exact addresses appear only when the sale starts.",
  openGraph: {
    title: "FrugalFindr — Yard Sales & Thrift Near You",
    description:
      "Find yard sales and thrift treasures near you. Privacy-first location sharing for hosts.",
    url: "https://frugalfindr.com",
    siteName: "FrugalFindr",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "FrugalFindr",
    description: "Yard sales and thrift shops near you.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased bg-[#F8F7F4] text-[#1B1B1B]`}>
        <header className="border-b border-[#E5E7EB] bg-white/90 backdrop-blur sticky top-0 z-50">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
            <Link href="/" className="text-xl font-extrabold text-[#2D6A4F]">
              FrugalFindr
            </Link>
            <nav className="flex items-center gap-4 text-sm font-medium text-[#6B7280]">
              <Link href="/#features" className="hover:text-[#2D6A4F]">Features</Link>
              <Link href="/#pricing" className="hover:text-[#2D6A4F]">Pricing</Link>
              <Link href="/privacy" className="hover:text-[#2D6A4F]">Privacy</Link>
              <Link href="/terms" className="hover:text-[#2D6A4F]">Terms</Link>
              <Link
                href="/#download"
                className="rounded-full bg-[#2D6A4F] px-4 py-2 text-white hover:bg-[#40916C]"
              >
                Get the app
              </Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="mt-20 border-t border-[#E5E7EB] bg-white">
          <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-10 text-sm text-[#6B7280] md:flex-row md:justify-between">
            <div>
              <p className="font-bold text-[#2D6A4F]">FrugalFindr</p>
              <p className="mt-1">Yard sales & thrift near you.</p>
            </div>
            <div className="flex flex-wrap gap-4">
              <Link href="/privacy">Privacy Policy</Link>
              <Link href="/terms">Terms of Service</Link>
              <a href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@frugalfindr.com"}`}>
                Support
              </a>
            </div>
            <p>© {new Date().getFullYear()} FrugalFindr</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
