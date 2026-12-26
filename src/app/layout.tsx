import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Geist, Bricolage_Grotesque, Geist_Mono } from "next/font/google";
import "@/app/globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { SoundProvider } from "@/components/providers/sound-provider";
import { Providers } from "@/components/providers";
import { ConsoleEasterEgg } from "@/components/public/console-easter-egg";
import { EasterEggHost } from "@/components/public/easter-egg-host";
import { TerminalProvider } from "@/components/providers/terminal-provider";
import { Toaster } from "sonner";
import { getSiteUrl } from "@/lib/site";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap"
});

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap"
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap"
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "John Lyold Lozada — Creative Developer",
    template: "%s | John Lyold Lozada"
  },
  description: "Full-stack developer crafting tactile, editorial web experiences and resilient software.",
  keywords: ["John Lyold Lozada", "Loz", "Creative Developer", "Portfolio", "Software Engineer", "Next.js"],
  authors: [{ name: "John Lyold Lozada" }],
  openGraph: {
    title: "John Lyold Lozada — Creative Developer",
    description: "Full-stack developer crafting tactile, editorial web experiences and resilient software.",
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    title: "John Lyold Lozada — Creative Developer",
    description: "Full-stack developer crafting tactile, editorial web experiences and resilient software."
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${geist.variable} ${bricolageGrotesque.variable} ${geistMono.variable} font-sans antialiased`}
        suppressHydrationWarning
      >
        <ConsoleEasterEgg />
        <EasterEggHost />
        <Providers>
          <TerminalProvider>
            <SoundProvider>
              <ThemeProvider>
                {children}
                <Toaster position="bottom-right" theme="dark" />
              </ThemeProvider>
            </SoundProvider>
          </TerminalProvider>
        </Providers>
      </body>
    </html>
  );
}
