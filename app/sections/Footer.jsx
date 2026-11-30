"use client";

import Image from "next/image";
import { memo, useEffect, useRef, useState } from "react";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { getCurrentDayPhase } from "../lib/dayPhase";
import morning from "../../public/newimages/morningfoot.png";
import afternoon from "../../public/newimages/afternoonfoot.png";
import evening from "../../public/newimages/nightfoot.png";
import night from "../../public/newimages/footer-4.png";
import farewellSticker from "../../public/newimages/sayonara-wave.webp";
import "./Footer.css";

const LANDSCAPES = { morning, afternoon, evening, night };

function Footer() {
  const footerRef = useRef(null);
  const [phase, setPhase] = useState(getCurrentDayPhase);

  useEffect(() => {
    let timer;
    function syncPhase() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      setPhase(getCurrentDayPhase());
      timer = window.setTimeout(syncPhase, 60000 - Date.now() % 60000);
    }
    syncPhase();
    document.addEventListener("visibilitychange", syncPhase);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", syncPhase);
    };
  }, []);

  useEffect(() => {
    const footer = footerRef.current;
    let top;
    function syncVisibility() {
      // Uncover one screen ahead so images can paint before a fast arrival and
      // keyboard navigation can reach the links from the preceding section.
      const covered = window.scrollY + 2 * window.innerHeight < top;
      if (footer.inert === covered) return;
      footer.inert = covered;
    }
    function measure() {
      top = footer.getBoundingClientRect().top + window.scrollY;
      syncVisibility();
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    observer.observe(footer);
    window.addEventListener("scroll", syncVisibility, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", syncVisibility);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <footer ref={footerRef} id="footer" className="portfolio-footer">
      <div className="footer-landscape" aria-hidden="true">
        <Image
          src={LANDSCAPES[phase]}
          alt=""
          fill
          sizes="(max-aspect-ratio: 8/5) 160vh, 100vw"
          placeholder="blur"
        />
      </div>
      <div className="footer-mist" aria-hidden="true" />
      <div className="footer-inner">
        <div className="footer-signature">
          <h2>
            Sayonara!
            <Image className="footer-sticker" src={farewellSticker} alt="" unoptimized />
          </h2>
          <a className="footer-contact" href="mailto:kharevedant05@gmail.com">
            Send me a note <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
        <div className="footer-baseline">
          <small>© 2024 Vedant Khare. All rights reserved.</small>
          <a href="https://github.com/KhareV" target="_blank" rel="noopener noreferrer"
            aria-label="Visit GitHub profile">
            GitHub <ArrowUpRight aria-hidden="true" />
          </a>
          <a className="footer-top" href="#top">Back to top <ArrowUp aria-hidden="true" /></a>
        </div>
      </div>
    </footer>
  );
}

export default memo(Footer);
