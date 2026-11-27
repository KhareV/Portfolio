"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useInView } from "framer-motion";
import dynamic from "next/dynamic";
import { Mail, Copy, Check, Code2, Globe2, Heart } from "lucide-react";
import Button from "../components/Button.jsx";
import Sunflower from "../components/Sunflower.jsx";
import TechMarquee from "../components/TechMarquee.jsx";
import {
  spacing,
  layout,
  responsive,
  transitions,
  cn,
} from "../styles/spacing.jsx";
import useDeviceDetection from "../hooks/useDeviceDetection.jsx";
import SceneBoundary from "../components/SceneBoundary.jsx";

// Hanging ID badge (React Bits Lanyard, three.js): client-only, loaded when the card nears view.
const Lanyard = dynamic(() => import("../components/Lanyard.jsx"), {
  ssr: false,
});

// Holographic profile card (React Bits HoloCard): client-only, loaded when the card nears view.
const HoloCard = dynamic(() => import("../components/HoloCard.jsx"), {
  ssr: false,
});

const EMAIL_ADDRESS = "kharevedant05@gmail.com";
const PROFILE_NAME = "Vedant Khare";
const PROFILE_IMAGE_SRC = "/newimages/vedant-profile.jpg";
const BADGE_IMAGE_SRC = "/newimages/vedant-badge.webp";
const PROFILE_MARQUEE_COUNT = 7;
const COPY_RESET_DELAY_MS = 4000;
const SOFT_CARD_CLASS =
  "relative overflow-hidden rounded-[30px] border border-[#d4d7cf] bg-[#f6f7f1] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_10px_28px_rgba(121,126,112,0.12)]";
const FIXED_SIZE_CARD_CLASS = "w-full h-full";

const SLIDE_IN_VARIANTS = {
  hidden: { opacity: 0, x: -50 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 1, ease: "easeInOut" },
  },
};

const HOLO_CARD_IMAGE_SRC = "/newimages/giratina-holo.webp";
const HOLO_CARD_ALT = "Holographic Japanese Giratina V Pokémon card";

const PROFILE_NAME_ITEMS = Array.from(
  { length: PROFILE_MARQUEE_COUNT },
  (_, index) => index,
);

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

const AnimatedCard = ({ className, delay, children }) => (
  <motion.div
    className={className}
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true }}
    variants={SLIDE_IN_VARIANTS}
    transition={{ delay }}
  >
    {children}
  </motion.div>
);

const ProfileTickerRow = memo(function ProfileTickerRow({
  className,
  dimLastItem = false,
}) {
  return (
    <div className={cn(className, layout.flex.center)}>
      {PROFILE_NAME_ITEMS.map((item) => (
        <span
          key={`${className}-${item}`}
          className={cn(
            "mx-4",
            responsive.text["3xl"],
            dimLastItem && item === PROFILE_NAME_ITEMS.length - 1
              ? "text-gray-300"
              : "text-[#8d9189]",
          )}
        >
          {PROFILE_NAME}
        </span>
      ))}
    </div>
  );
});

// Profile photo shown in the badge area before the lanyard mounts, when heavy
// visuals are off (phones, reduced motion), or if the 3D scene fails.
const profilePhoto = (
  <Image
    src={PROFILE_IMAGE_SRC}
    alt="Portrait of Vedant Khare"
    fill
    sizes="(max-width: 768px) 100vw, (max-width: 1280px) 45vw, 30vw"
    className="object-cover"
  />
);

// Plain card shown before the holo card mounts, when heavy visuals are off, or if it fails.
const holoCardStatic = (width) => (
  <div
    className="relative overflow-hidden rounded-[14px] shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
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
  const { isMobile } = useDeviceDetection();
  const [hasCopied, setHasCopied] = useState(false);
  const copyResetTimeoutRef = useRef(null);
  const lanyardRef = useRef(null);
  const isLanyardNear = useInView(lanyardRef, {
    once: true,
    margin: "260px 0px",
  });
  const shouldRenderLanyard = !disableHeavyVisuals && isLanyardNear;
  const holoCardRef = useRef(null);
  const isHoloCardNear = useInView(holoCardRef, {
    once: true,
    margin: "260px 0px",
  });
  const shouldRenderHoloCard = !disableHeavyVisuals && isHoloCardNear;
  const holoCardWidth = isMobile ? 158 : 214;

  useEffect(() => {
    return () => {
      if (copyResetTimeoutRef.current !== null) {
        window.clearTimeout(copyResetTimeoutRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await copyToClipboard(EMAIL_ADDRESS);
      setHasCopied(true);

      if (copyResetTimeoutRef.current !== null) {
        window.clearTimeout(copyResetTimeoutRef.current);
      }

      copyResetTimeoutRef.current = window.setTimeout(() => {
        setHasCopied(false);
      }, COPY_RESET_DELAY_MS);
    } catch (error) {
      console.error("Copy failed", error);
    }
  }, []);

  return (
    <section
      className={cn(
        "c-space",
        "bg-[#FEFFFC]",
        spacing.section.marginTop,
        spacing.section.paddingY,
      )}
      id="about"
    >
      <motion.h2
        className="text-3xl sm:text-4xl md:text-6xl font-semibold tracking-tighter text-slate-900 mb-10 sm:mb-14 font-site-default"
        initial={{ x: -50, opacity: 0 }}
        whileInView={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
        viewport={{ once: true, amount: 0.1 }}
      >
        About Me
      </motion.h2>
      <div
        className={cn(
          layout.grid.cols3,
          "xl:grid-rows-6",
          spacing.grid.gap,
          "h-full",
          "px-2 sm:px-4 md:px-8",
        )}
      >
        {/* First Grid Item - Profile: hanging ID badge, name ticker, intro */}
        <AnimatedCard
          className="col-span-1 md:col-span-1 xl:row-span-3"
          delay={0.3}
        >
          <div
            className={cn(FIXED_SIZE_CARD_CLASS, SOFT_CARD_CLASS, "flex flex-col")}
          >
            <div
              ref={lanyardRef}
              // grows into whatever height the grid row gives the card, so the
              // badge fills the space instead of leaving a gap under the text
              className="relative w-full min-h-[300px] sm:min-h-[340px] flex-1"
            >
              {shouldRenderLanyard ? (
                <>
                  {/* Name ticker runs behind the hanging badge (the 3D canvas is
                      transparent around the card and strap) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[55%] z-0 -translate-y-1/2"
                  >
                    <div className="relative flex overflow-hidden">
                      <ProfileTickerRow className="animate-profile-scroll-1 whitespace-nowrap" />
                      <ProfileTickerRow
                        className="absolute top-0 animate-profile-scroll-2 whitespace-nowrap"
                        dimLastItem
                      />
                    </div>
                  </div>
                  <div className="absolute inset-0 z-10">
                    <SceneBoundary name="AboutLanyard" fallback={profilePhoto}>
                      <Lanyard
                        frontImage={BADGE_IMAGE_SRC}
                        cardColor="#f6f7f1"
                        strapColor="#2c2f2a"
                        finish="glossy"
                        size={0.55}
                        strapLength={0.5}
                        metal="silver"
                        breeze={0.4}
                      />
                    </SceneBoundary>
                  </div>
                </>
              ) : (
                profilePhoto
              )}
            </div>

            {/* Without the 3D badge (phones, reduced motion) the ticker stays under the photo */}
            {!shouldRenderLanyard ? (
              <div className="relative flex overflow-hidden py-1">
                <ProfileTickerRow className="animate-profile-scroll-1 whitespace-nowrap" />
                <ProfileTickerRow
                  className="absolute top-1 animate-profile-scroll-2 whitespace-nowrap"
                  dimLastItem
                />
              </div>
            ) : null}

            <div className="relative profile-container pt-3">
              <p className="profile-heading font-site-default text-[#2c2f2a]">
                Hi, I'm Vedant Khare
              </p>
              <p className="profile-description text-[#5a5f58]">
                With experience in web development, I have honed my skills in
                both frontend and backend technologies, including HTML, CSS,
                JavaScript, React, Next.js, Node.js, and MongoDB. I've
                completed over 20 projects, creating dynamic and responsive web
                applications tailored to user needs.
              </p>
            </div>
          </div>
        </AnimatedCard>
        {/* Second Grid Item - Tech Stack */}
        <AnimatedCard
          className="col-span-1 md:col-span-1 xl:row-span-3"
          delay={0.6}
        >
          <div
            className={cn(
              "group",
              FIXED_SIZE_CARD_CLASS,
              SOFT_CARD_CLASS,
              "transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(121,126,112,0.16)]",
            )}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-[#f7efe6]/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <Image
              src="/newimages/cherry.png"
              alt="Cherry blossom illustration"
              width={960}
              height={640}
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 45vw, 30vw"
              className="object-contain opacity-90 transition-all duration-300"
            />
            <div className="relative p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-[#f5ecdf] rounded-lg border border-[#e6d5b8]">
                  <Code2 className="w-6 h-6 text-yellow-500" />
                </div>
                <h3 className="font-site-default text-2xl text-[#2c2f2a] group-hover:text-[#8f6a2d] transition-colors duration-300">
                  Tech Stack
                </h3>
              </div>
              <p className="text-[0.98rem] leading-relaxed text-[#5a5f58]">
                I specialize in a variety of languages, frameworks, and tools,
                including HTML, CSS, JavaScript, React, Redux, Vue, Next.js,
                Node.js, Express, MongoDB, MySQL, GraphQL, Apollo Client, and
                Tailwind CSS, enabling me to build robust and scalable
                applications.
              </p>
            </div>
          </div>
        </AnimatedCard>

        {/* Third Grid Item - Holo card (was the globe) */}
        <AnimatedCard
          className="col-span-1 md:col-span-1 xl:row-span-4"
          delay={0.9}
        >
          <div
            className={cn(
              "group",
              FIXED_SIZE_CARD_CLASS,
              SOFT_CARD_CLASS,
              "transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(121,126,112,0.16)]",
            )}
          >
            <div className="absolute inset-0 bg-gradient-to-br  duration-300" />
            <div
              ref={holoCardRef}
              className="rounded-3xl w-full h-[240px] sm:h-[326px] flex justify-center items-center bg-black
            "
            >
              {!shouldRenderHoloCard ? (
                holoCardStatic(holoCardWidth)
              ) : (
                <SceneBoundary
                  name="AboutHoloCard"
                  fallback={holoCardStatic(holoCardWidth)}
                >
                  <HoloCard
                    image={HOLO_CARD_IMAGE_SRC}
                    alt={HOLO_CARD_ALT}
                    preset="bursts"
                    width={holoCardWidth}
                  />
                </SceneBoundary>
              )}
            </div>
            <div className="relative p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-[#e9f0f7] rounded-lg border border-[#cadef0]">
                  <Globe2 className="w-6 h-6 text-blue-500" />
                </div>
                <h3 className="font-site-default text-[1.35rem] leading-snug text-[#2c2f2a]">
                  I'm very flexible with time zone communications & locations
                </h3>
              </div>
              <p className="mb-6 text-[0.98rem] text-[#5a5f58]">
                I&apos;m based in Chennai, India and open to remote work
                worldwide.
              </p>
              <a href="#contact">
                <Button
                  name="Contact Me"
                  isBeam
                  containerClass={cn("w-full")}
                />
              </a>
              <div className="mt-4 flex justify-center">
                <Sunflower className="w-[90px] h-[90px] sm:w-[140px] sm:h-[140px] md:w-[260px] md:h-[260px] lg:w-[340px] lg:h-[340px] mt-5 sm:mt-7" />
              </div>
            </div>
          </div>
        </AnimatedCard>

        {/* Fourth Grid Item - Passion */}
        <AnimatedCard
          className="col-span-1 md:col-span-2 xl:col-span-2 xl:row-span-3"
          delay={1.2}
        >
          <div
            className={cn(
              "group",
              FIXED_SIZE_CARD_CLASS,
              SOFT_CARD_CLASS,
              "transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(121,126,112,0.16)]",
              transitions.default,
            )}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-[#f0e8f6]/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <Image
              src="/newimages/coast.png"
              alt="Coastal landscape illustration"
              width={960}
              height={640}
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 66vw, 60vw"
              className="object-contain opacity-90 transition-all duration-300"
            />
            <div className="relative p-6">
              <div className="flex items-center gap-3 mb-4">
                <motion.div
                  className="p-2 bg-[#eee7f8] rounded-lg border border-[#d8c9f2]"
                  whileHover={{ scale: 1.1 }}
                  transition={{ type: "spring", stiffness: 400 }}
                >
                  <Heart
                    className="w-6 h-6 text-purple-500"
                    fill="currentColor"
                  />
                </motion.div>
                <h3 className="font-site-default text-2xl text-[#2c2f2a] group-hover:text-purple-600 transition-colors duration-300">
                  My Passion for Coding
                </h3>
              </div>
              <p className="mb-6 leading-relaxed text-[0.98rem] text-[#5a5f58]">
                I love solving problems and building things through code.
                Programming isn&apos;t just my profession—it&apos;s my passion.
                I enjoy exploring new technologies, and enhancing my skills.
              </p>
              <TechMarquee />
            </div>
          </div>
        </AnimatedCard>

        {/* Fifth Grid Item - Contact */}
        <AnimatedCard
          className="col-span-1 md:col-span-1 xl:col-span-1 xl:row-span-2"
          delay={1.5}
        >
          <div
            className={cn(
              "group",
              FIXED_SIZE_CARD_CLASS,
              SOFT_CARD_CLASS,
              "transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_34px_rgba(121,126,112,0.16)]",
              transitions.default,
            )}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-[#e9f4ea]/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <Image
              src="/newimages/rooftop.png"
              alt="Rooftop city view"
              width={960}
              height={640}
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 45vw, 30vw"
              className="w-full h-[220px] sm:h-[250px] md:h-[276px] object-cover object-center opacity-90 transition-all duration-300"
            />
            <div className={cn("space-y-4 relative p-6")}>
              <div className="flex items-center justify-center gap-2 mb-4">
                <Mail className="w-5 h-5 text-green-500" />
                <p className="text-center font-semibold text-[#2c2f2a]">
                  Contact me
                </p>
              </div>
              <motion.button
                type="button"
                className={cn(
                  "copy-container cursor-pointer flex items-center justify-center gap-3 p-4 bg-[#f0f3ea] rounded-xl border border-[#cfd8c4] hover:border-green-500/40",
                  transitions.default,
                )}
                onClick={handleCopy}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                aria-label="Copy email address to clipboard"
              >
                <motion.div
                  animate={hasCopied ? { scale: [1, 1.2, 1] } : {}}
                  transition={{ duration: 0.3 }}
                >
                  {hasCopied ? (
                    <Check className="w-5 h-5 text-green-500" />
                  ) : (
                    <Copy className="w-5 h-5 text-[#6e746a] group-hover:text-green-500 transition-colors" />
                  )}
                </motion.div>
                <p
                  className={cn(
                    "text-sm md:text-base lg:text-lg font-medium hover:scale-105",
                    transitions.default,
                    hasCopied
                      ? "text-green-600"
                      : "text-[#5d645a] group-hover:text-[#2f3d2f]",
                  )}
                >
                  {EMAIL_ADDRESS}
                </p>
              </motion.button>
              {hasCopied && (
                <motion.p
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-center text-green-600 text-sm"
                  aria-live="polite"
                >
                  Email copied to clipboard!
                </motion.p>
              )}
            </div>
          </div>
        </AnimatedCard>
      </div>
    </section>
  );
};

export default memo(About);
