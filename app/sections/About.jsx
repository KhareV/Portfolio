"use client";

import { memo, useRef } from "react";
import Image from "next/image";
import { useInView } from "motion/react";
import dynamic from "next/dynamic";
import { ArrowUpRight, MapPin } from "lucide-react";
import Sunflower from "../components/Sunflower.jsx";
import "./About.css";
import SceneBoundary from "../components/SceneBoundary.jsx";
import CopyEmail from "../components/CopyEmail.jsx";
import useScrollQuiet from "../hooks/useScrollQuiet";

// Dithered picture that reveals in colour under the cursor (React Bits DitherVeil, ogl).
const DitherVeil = dynamic(() => import("../components/DitherVeil.jsx"), {
  ssr: false,
});

// Hanging ID badge (React Bits Lanyard, three.js): client-only, loaded when the card nears view.
const Lanyard = dynamic(() => import("../components/Lanyard.jsx"), {
  ssr: false,
});

// Holographic profile card (React Bits HoloCard): client-only, loaded when the card nears view.
const HoloCard = dynamic(() => import("../components/HoloCard.jsx"), {
  ssr: false,
});

const EMAIL_ADDRESS = "kharevedant05@gmail.com";
const BADGE_IMAGE_SRC = "/newimages/vedant-badge.webp";
const CONTACT_SCENE_SRC = "/newimages/chrome-head.jpg";
const HOLO_CARD_IMAGE_SRC = "/newimages/giratina-holo.webp";
const HOLO_CARD_ALT = "Holographic Japanese Giratina V Pokémon card";

const toolkit = [
  ["Interface", "HTML, CSS, JavaScript, React, Redux, Vue, Tailwind CSS"],
  ["Application", "Next.js, Node.js, Express"],
  ["Data", "MongoDB, MySQL, GraphQL, Apollo Client"],
];

const fallbackCopyToClipboard = (text) => {
  if (typeof document === "undefined") {
    return false;
  }

  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.setAttribute("readonly", "");
  textArea.style.position = "fixed";
  textArea.style.opacity = "0";
  textArea.style.pointerEvents = "none";
  document.body.appendChild(textArea);
  textArea.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }

  document.body.removeChild(textArea);
  return copied;
};

const copyToClipboard = async (text) => {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  if (!fallbackCopyToClipboard(text)) {
    throw new Error("Clipboard API unavailable");
  }
};

const contactScenePhoto = (
  <Image src={CONTACT_SCENE_SRC} alt="Reflective chrome head" fill
    sizes="(min-width: 900px) 35vw, 90vw" className="object-contain" />
);

const profileBadge = (
  <div className="folio-static-badge">
    <Image src={BADGE_IMAGE_SRC} alt="Portrait of Vedant Khare on his ID badge"
      fill sizes="160px" className="object-cover" />
  </div>
);

// Plain card shown before the holo card mounts, when heavy visuals are off, or if it fails.
const holoCardStatic = (width) => (
  <div
    className="relative max-w-full overflow-hidden rounded-[14px] shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
    style={{ width, aspectRatio: "731 / 1024" }}
  >
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img
      src={HOLO_CARD_IMAGE_SRC}
      alt={HOLO_CARD_ALT}
      className="absolute inset-0 h-full w-full object-cover"
      draggable={false}
    />
  </div>
);

const About = ({ disableHeavyVisuals = false }) => {
  const lanyardRef = useRef(null);
  const isLanyardNear = useInView(lanyardRef, {
    once: true,
    margin: "520px 0px",
  });
  // Creating its WebGL context waits on the GPU process for tens of
  // milliseconds: do it during a pause in scrolling when there is one.
  const isQuiet = useScrollQuiet(!disableHeavyVisuals && !isLanyardNear);
  const shouldRenderLanyard = !disableHeavyVisuals && (isLanyardNear || isQuiet);
  const contactSceneRef = useRef(null);
  const isContactSceneNear = useInView(contactSceneRef, {
    once: true,
    margin: "260px 0px",
  });
  const shouldRenderDither = !disableHeavyVisuals && isContactSceneNear;
  const holoCardRef = useRef(null);
  const isHoloCardNear = useInView(holoCardRef, {
    once: true,
    margin: "260px 0px",
  });
  const shouldRenderHoloCard = !disableHeavyVisuals && isHoloCardNear;
  const holoCardWidth = 200;

  return (
    <section id="about" className="about-folio" aria-labelledby="folio-heading">
      <header className="folio-mast">
        <h2 id="folio-heading">About <em>me.</em></h2>
        <div className="folio-panorama" aria-hidden="true" />
        <span className="folio-location"><MapPin size={14} aria-hidden="true" /> Chennai, India</span>
      </header>

      <div className="folio-spread">
        <article className="folio-profile">
          <div className="folio-badge-stage" ref={lanyardRef}>
            {shouldRenderLanyard ? (
              <SceneBoundary name="AboutLanyard" fallback={profileBadge}>
                <Lanyard frontImage={BADGE_IMAGE_SRC} cardColor="#f3ead9" strapColor="#202e39"
                  finish="glossy" size={0.55} strapLength={0.5} metal="silver" breeze={0.4} />
              </SceneBoundary>
            ) : profileBadge}
          </div>
          <div className="folio-bio">
            <p className="folio-label">Full-stack developer</p>
            <h3>Vedant<br /><em>Khare</em></h3>
            <p>I study computer science at VIT Chennai. I led the team behind MedWE, a telemedicine and medicine delivery platform that reached the Smart India Hackathon finals.</p>
            <a className="folio-link" href="#projects">Explore my projects <ArrowUpRight size={16} /></a>
          </div>
        </article>

        <figure className="folio-collectible">
          <div ref={holoCardRef} className="folio-card-stage">
            <div className="folio-card-mount">
              {shouldRenderHoloCard ? (
                <SceneBoundary name="AboutHoloCard" fallback={holoCardStatic(holoCardWidth)}>
                  <HoloCard image={HOLO_CARD_IMAGE_SRC} alt={HOLO_CARD_ALT} preset="bursts" width={holoCardWidth} />
                </SceneBoundary>
              ) : holoCardStatic(holoCardWidth)}
            </div>
          </div>
          <figcaption><span>Giratina V</span><small>(Yes, I really own this!)</small></figcaption>
        </figure>

        <article className="folio-tools">
          <h3>My toolkit</h3>
          <dl>{toolkit.map(([group, tools]) => (
            <div key={group}><dt>{group}</dt><dd>{tools}</dd></div>
          ))}</dl>
        </article>

        <figure className="folio-botany">
          <Image src="/paper/sunflower-cyanotype.webp" alt="Indigo cyanotype study of a sunflower’s seed spirals and petals"
            fill sizes="(max-width: 720px) 94vw, 54vw" className="folio-cyanotype" />
          <div className="folio-flower-stage"><Sunflower /></div>
          <figcaption><i lang="la">Helianthus annuus</i></figcaption>
        </figure>

        <article className="folio-contact">
          <div className="folio-head-stage" ref={contactSceneRef}>
            {shouldRenderDither ? (
              <SceneBoundary name="AboutDitherVeil" fallback={contactScenePhoto}>
                <DitherVeil src={CONTACT_SCENE_SRC} />
              </SceneBoundary>
            ) : contactScenePhoto}
          </div>
          <div className="folio-contact-copy">
            <h3>Get in <em>touch.</em></h3>
            <p>Based in Chennai and open to remote work worldwide.</p>
            <div className="folio-contact-actions">
              <CopyEmail email={EMAIL_ADDRESS} copyToClipboard={copyToClipboard} />
              <a className="folio-link" href="#contact">Contact me <ArrowUpRight size={16} /></a>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
};

export default memo(About);
