import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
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
  title: "Clever Sales Recruitment Prototype",
  description:
    "Requirement-driven frontend prototype for candidate and employer recruitment workflows.",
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
        <Toaster position="top-center" richColors duration={3000} />
      </body>
    </html>
  );
}
