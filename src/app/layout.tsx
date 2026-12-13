import type { Metadata } from "next";
import localFont from "next/font/local";
import { StoreProvider } from "@/store/store-provider";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/geist-latin.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-geist-sans",
});

export const metadata: Metadata = {
  title: {
    default: "PulseFeed | Personalized Content Intelligence",
    template: "%s | PulseFeed",
  },
  description:
    "PulseFeed is a personalized content intelligence dashboard for news, movie recommendations, and social posts.",
  applicationName: "PulseFeed",
  authors: [{ name: "Ameesh Karthik" }],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="dark" className={geistSans.variable}>
      <body className="flex min-h-svh flex-col font-sans antialiased">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
