import type { Metadata } from "next";
import { DM_Sans, Nunito } from "next/font/google";
import "./globals.css";
import { AppFrame } from "@/components/shell/app-frame";

// Static 400/500/600 only on purpose: 700/800 text renders from the 600 face, which is the intended look.
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-dm-sans" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });

export const metadata: Metadata = {
  title: { template: "%s · Sprig", default: "Sprig" },
  description: "A personal blog: long-form essays and quick notes on slow software, design and the craft of making things.",
  applicationName: "Sprig",
};

// Runs before paint: dark is the server default, so only a saved "light" choice needs undoing.
const bootScript = `try{var d=document.documentElement;if(localStorage.getItem("theme")==="light")d.classList.remove("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`dark ${dmSans.variable} ${nunito.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="antialiased">
        <AppFrame>{children}</AppFrame>
      </body>
    </html>
  );
}
