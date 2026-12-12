import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Space_Grotesk } from "next/font/google";
import "@/app/globals.css";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { SoundProvider } from "@/components/providers/sound-provider";
import { Providers } from "@/components/providers";
import { BsodOverlay } from "@/components/public/bsod-overlay";
import { ConsoleEasterEgg } from "@/components/public/console-easter-egg";
import { MatrixOverlay } from "@/components/public/matrix-overlay";
import { AiTakeoverOverlay } from "@/components/public/ai-takeover-overlay";
import { TerminalProvider } from "@/components/providers/terminal-provider";
import { Toaster } from "sonner";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans"
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display"
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://lozportfolio.vercel.app"),
  title: {
    default: "Loz | Developer Portfolio",
    template: "%s | Loz"
  },
  description: "Creative developer crafting dynamic, interactive web experiences and robust applications.",
  keywords: ["Loz", "Developer", "Portfolio", "Software Engineer", "Web Development"],
  authors: [{ name: "Loz" }],
  openGraph: {
    title: "Loz | Developer Portfolio",
    description: "Creative developer crafting dynamic, interactive web experiences and robust applications.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Loz | Developer Portfolio",
    description: "Creative developer crafting dynamic, interactive web experiences and robust applications.",
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body className={`${inter.variable} ${spaceGrotesk.variable} font-sans antialiased`} suppressHydrationWarning>
        <BsodOverlay />
        <MatrixOverlay />
        <ConsoleEasterEgg />
        <AiTakeoverOverlay />
        <TerminalProvider>
          <Providers>
            <SoundProvider>
              <ThemeProvider>
                {children}
                <Toaster position="bottom-right" theme="dark" />
              </ThemeProvider>
            </SoundProvider>
          </Providers>
        </TerminalProvider>
      </body>
    </html>
  );
}
