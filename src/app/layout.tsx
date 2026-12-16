import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { themeInitScript } from "@/components/ThemeToggle";
import { prefsInitScript } from "@/lib/prefs-script";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "MRA Group · Timeline Tracker",
  description: "Timeline project, agenda, dan task MRA Group",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme and the per-device prefs (font size, colors, motion) are set before paint, so the server markup differs on purpose.
    <html lang="id" className={`${jakarta.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript + prefsInitScript }} />
      </head>
      <body className="min-h-full font-sans text-sm">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
