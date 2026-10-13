import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { LocalizedToaster } from "./components/LocalizedToaster";
import "./globals.css";

const discoveryFont = localFont({
  src: [
    {
      path: "../public/fonts/Discovery_Fs-Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../public/fonts/Discovery_Fs-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../public/fonts/Discovery_Fs-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../public/fonts/Discovery_Fs-Demibold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../public/fonts/Discovery_Fs-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-discovery",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Clever | גיוס אנשי מכירות",
  description:
    "Clever מחברת בין אנשי מכירות למעסיקים עם אחוזי התאמה למשרות. Clever connects sales professionals with employers using job match percentages.",
  // Google Search Console ownership check (set GOOGLE_SITE_VERIFICATION to the tag's content value).
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${discoveryFont.variable} font-sans antialiased`}
      >
        {children}
        <LocalizedToaster />
      </body>
    </html>
  );
}
