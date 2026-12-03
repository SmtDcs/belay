import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RescueBid · Pre-liquidation rescue for Aave on Avalanche",
  description:
    "Pre-liquidation protection and keeper auction for Aave V3 borrowers on Avalanche Fuji.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#07090d] text-zinc-100 font-sans selection:bg-rose-500/30 selection:text-rose-100">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
