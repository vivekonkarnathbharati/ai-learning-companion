import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const display = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});
const sans = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "The AI Learning Companion — Teach, Don't Tell",
  description:
    "Socratic Binary Search tutor that guides learners through progressive hints and targeted questions.",
  openGraph: {
    title: "The AI Learning Companion",
    description: "Teach, Don't Tell.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#070a12",
  colorScheme: "dark",
};

/**
 * Root Next.js layout configuring Space Grotesk, Inter, and JetBrains Mono fonts.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
    >
      <body className="min-h-dvh bg-ink-950 font-sans text-fg-1 antialiased">
        {children}
      </body>
    </html>
  );
}
