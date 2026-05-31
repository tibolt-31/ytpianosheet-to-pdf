import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sheet Music Extractor",
  description: "Extract sheet music from YouTube videos",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0d0d12", color: "#e2d9c8" }}>
        {children}
      </body>
    </html>
  );
}
