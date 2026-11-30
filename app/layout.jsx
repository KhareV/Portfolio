import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
export const metadata = {
  title: "Vedant's Portfolio | Full-Stack Developer & Blockchain Enthusiast",
  description:
    "Portfolio of Vedant - Full-Stack Developer, Hackathon Finalist, Blockchain Developer, and AI/ML Enthusiast. Explore my projects including MedWE, SkillBridge, Voyageur, and PropertyDhundo.",
  keywords:
    "Full-Stack Developer, Blockchain, AI/ML, React, Next.js, Portfolio, Vedant, Web Development, Three.js",
  authors: [{ name: "Vedant" }],
  // Without NEXT_PUBLIC_SITE_URL the OG/Twitter image pointed at
  // http://localhost:3000. Fall back to Vercel's production URL, then to the
  // live domain.
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : "https://kharevedant.is-a.dev"),
  ),
  openGraph: {
    title: "Vedant's Portfolio",
    description: "Full-Stack Developer & Blockchain Enthusiast",
    type: "website",
    images: [
      {
        url: "/snoopy.png",
        // actual file dimensions (was declared as 1200x630)
        width: 1000,
        height: 1000,
        alt: "Vedant's Portfolio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vedant's Portfolio",
    description: "Full-Stack Developer & Blockchain Enthusiast",
    images: ["/snoopy.png"],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#232322",
};

// Runs while the HTML is parsed, before the first paint. A deep link (or the
// session flag the section e2e specs set) goes straight to the page, with no
// flash of the winter intro; otherwise, on devices that get the intro, its
// greeting font, models, Draco decoder and sky start downloading before any
// JavaScript runs.
// Mirrors WinterIntro's shouldSkipIntro and useRuntimePerformanceMode.
const INTRO_BOOT_SCRIPT = `(function(){try{
var d=document.documentElement,m=function(q){return window.matchMedia(q).matches};
if(location.hash.length>1||sessionStorage.getItem("winter-intro:skipped")==="1"){d.dataset.intro="skip";return}
var c=navigator.connection;
if(m("(prefers-reduced-motion: reduce)")||/android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent)||(m("(pointer: coarse)")&&innerWidth<900)||(c&&c.saveData))return;
var a=function(h,t){var l=document.createElement("link");l.rel="preload";l.as=t;l.crossOrigin="anonymous";l.href=h;document.head.appendChild(l)};
["/intro/winter.glb","/intro/restaurant.glb","/draco/draco_wasm_wrapper.js","/draco/draco_decoder.wasm"].forEach(function(h){a(h,"fetch")});
["px","nx","py","ny","pz","nz"].forEach(function(f){a("/intro/sky/"+f+".webp","fetch")});
a("/intro/fonts/winter-welcome.woff2","font");
}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    // The boot script may set data-intro before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
        {/* 96px copy of snoopy.png for the tab icon; the 1000px original stays the social preview */}
        <link rel="icon" type="image/png" sizes="96x96" href="/snoopy-icon.png" />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <div className="app-scale">{children}</div>
        <Analytics />
      </body>
    </html>
  );
}
