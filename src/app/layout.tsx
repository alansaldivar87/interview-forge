import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Interview Forge · Payments Engineering",
  description:
    "A hands-on interview lab for Java, Spring, Vert.x, Python, AI and payment-system leadership.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
