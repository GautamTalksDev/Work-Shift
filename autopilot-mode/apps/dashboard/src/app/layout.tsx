import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono, DM_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/providers/auth-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import { DemoModeProvider } from "@/providers/demo-mode-provider";
import { AnalyticsInit } from "@/components/analytics-init";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Autopilot Mode — Dashboard",
  description: "AI approval inbox for Slack — approve drafts before they send. One place for Live, Approvals, and Founder ideas.",
};

function ThemeScript() {
  const script = `
    (function() {
      try {
        var t = localStorage.getItem('dashboard-theme');
        var dark = t === 'dark' || (t !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.classList.toggle('dark', dark);
      } catch (e) {}
    })();
  `;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} ${dmSans.variable}`}
    >
      <body className="min-h-screen bg-background font-sans antialiased">
        <ThemeScript />
        <ThemeProvider>
          <AuthProvider>
            <AnalyticsInit />
            <DemoModeProvider>{children}</DemoModeProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
