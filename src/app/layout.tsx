import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "Chase — AR follow-up agent demo",
  description: "AR follow-up agent — human-in-the-loop demo",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <header className="bg-xero-navy text-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
            <span className="text-xl font-semibold">Chase</span>
            <span className="text-sm text-white/70">
              AR follow-up agent — human-in-the-loop demo
            </span>
          </div>
        </header>
        <main className="flex flex-1 flex-col">{children}</main>
        <footer className="bg-xero-navy text-white/70">
          <div className="mx-auto max-w-5xl px-6 py-4 text-xs">
            Independent portfolio demo by Sean O&apos;Reilly. Not affiliated
            with Xero. Xero-inspired palette used for context.
          </div>
        </footer>
      </body>
    </html>
  );
}
