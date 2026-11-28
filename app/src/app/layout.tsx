import type { Metadata, Viewport } from "next";
import { Poppins, Sora, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const sora = Sora({
  variable: "--font-heading",
  subsets: ["latin"],
  display: "swap",
  weight: ["600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ShopWello - Shop Smarter with AI",
    template: "%s | ShopWello",
  },
  description:
    "Discover products through conversation. ShopWello brings you a new way to shop with AI-powered chat, verified sellers, and escrow protection.",
  keywords: ["ecommerce", "AI shopping", "Nigeria", "online shopping", "chat commerce"],
  authors: [{ name: "ShopWello" }],
  creator: "ShopWello",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  openGraph: {
    type: "website",
    locale: "en_NG",
    siteName: "ShopWello",
    title: "ShopWello - Shop Smarter with AI",
    description: "Discover products through conversation with AI-powered chat commerce.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ShopWello - Shop Smarter with AI",
    description: "Discover products through conversation with AI-powered chat commerce.",
  },
  icons: {
    icon: "/images/favion.jpg",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#8DC63F" },
    { media: "(prefers-color-scheme: dark)", color: "#1A1A1A" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${poppins.variable} ${sora.variable} ${jetbrainsMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
