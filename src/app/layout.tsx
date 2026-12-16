import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { DataProvider } from "@/components/DataProvider";
import { MobileTop, Sidebar } from "@/components/Sidebar";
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
        <DataProvider>
          <div className="flex min-h-screen">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <MobileTop />
              <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
                {children}
              </main>
            </div>
          </div>
        </DataProvider>
      </body>
    </html>
  );
}
