import type { Metadata } from "next";
import { DM_Sans, Nunito } from "next/font/google";
import "./globals.css";
import { AppFrame } from "@/components/shell/app-frame";
import { SiteDataProvider } from "@/components/shell/site-data";
import { getAuthor, getTopics } from "@/lib/blog/data";
import { toSiteAuthor } from "@/lib/blog/site-data";
import { getSiteUrl } from "@/lib/site";

// Static 400/500/600 only on purpose: 700/800 text renders from the 600 face, which is the intended look.
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-dm-sans" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });

export const metadata: Metadata = {
  // Base for every relative URL in metadata (OG images, canonicals); the build warns without it.
  metadataBase: new URL(getSiteUrl()),
  title: { template: "%s · Sprig", default: "Sprig" },
  description: "A personal blog: long-form essays and quick notes on slow software, design and the craft of making things.",
  applicationName: "Sprig",
};

// Runs before paint: dark is the server default, so only a saved "light" choice needs undoing.
const bootScript = `try{var d=document.documentElement;if(localStorage.getItem("theme")==="light")d.classList.remove("dark")}catch(e){}`;

// Async on purpose: the author and topic list come from the cached, cookie-free anon client (data.ts), so this does NOT
// make any page dynamic. They reach client components through <SiteDataProvider>. A failed read throws, which keeps the
// previously generated page being served (ISR) instead of baking fallback content into it.
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [author, topics] = await Promise.all([getAuthor(), getTopics()]);
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`dark ${dmSans.variable} ${nunito.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="antialiased">
        <SiteDataProvider author={toSiteAuthor(author)} topics={topics}>
          <AppFrame>{children}</AppFrame>
        </SiteDataProvider>
      </body>
    </html>
  );
}
