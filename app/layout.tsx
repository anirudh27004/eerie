import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Eerie – Liquid Reveal",
  description: "High-performance liquid reveal interactive landing page",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
