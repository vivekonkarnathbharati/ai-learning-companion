import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The AI Learning Companion — Teach, Don't Tell",
  description:
    "Socratic Binary Search tutor that guides learners through progressive hints and targeted questions.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/35 via-slate-950 to-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
