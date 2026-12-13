import type { Metadata } from "next";
import { Geist, Geist_Mono, Syne } from "next/font/google";
import Link from "next/link";

import "./globals.css";

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
});

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

const display = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
});

export const metadata: Metadata = {
  title: {
    default: "PoolWise",
    template: "%s · PoolWise",
  },
  description:
    "A read-only Solana desk: one pool, a rebalance comparison, and a hedge curve with funding kept separate.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full text-[15px] leading-relaxed">
        <header className="no-print sticky top-0 z-20 border-b border-white/10 bg-[#070b14]/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="font-heading text-lg tracking-tight">
              PoolWise
            </Link>
            <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex">
              <Link href="/#desk" className="hover:text-white">Desk</Link>
              <Link href="/#rebalance" className="hover:text-white">Rebalance</Link>
              <Link href="/#hedge" className="hover:text-white">Hedge</Link>
              <Link href="/#method" className="hover:text-white">Method</Link>
              <Link href="/preview" className="hover:text-white">Sample</Link>
            </nav>
            <Link
              href="/#open"
              className="rounded-md bg-[#3b82f6] px-3 py-1.5 text-sm font-medium text-white shadow-[0_0_24px_rgb(59_130_246/0.45)] transition hover:bg-[#60a5fa]"
            >
              Open a pool
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-white/10">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="font-heading text-lg">PoolWise</p>
              <p className="mt-2 text-sm text-muted-foreground">
                A read-only desk for one Solana pool. It does not send a transaction or promise a return.
              </p>
            </div>
            <div>
              <p className="text-sm font-medium">Plan</p>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                <li><Link href="/#open" className="hover:text-white">Open a pool</Link></li>
                <li><Link href="/#rebalance" className="hover:text-white">Rebalance simulator</Link></li>
                <li><Link href="/#hedge" className="hover:text-white">Hedge calculator</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-medium">Read</p>
              <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                <li><Link href="/#method" className="hover:text-white">How a number is made</Link></li>
                <li><Link href="/#limits" className="hover:text-white">Limits</Link></li>
                <li><Link href="/preview" className="hover:text-white">Sample memo</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-medium">Data</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Data by Coingecko API, when a live pool is loaded. Market numbers and on-chain safety flags stay labeled.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
