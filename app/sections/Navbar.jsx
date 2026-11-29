"use client";

import { forwardRef, memo, useEffect, useState } from "react";
import { FaGithub } from "react-icons/fa";
import PillNav from "../components/PillNav.jsx";

const GITHUB_URL = "https://github.com/KhareV";

const NAV_ITEMS = [
  { label: "Home", href: "#hero" },
  { label: "About", href: "#about" },
  { label: "Work", href: "#projects" },
  { label: "Career", href: "#work" },
  { label: "Contact", href: "#contact" },
  {
    label: "Github",
    href: GITHUB_URL,
    icon: <FaGithub aria-hidden="true" />,
    ariaLabel: "Github (opens in a new tab)",
  },
];

// Sections the dot follows while scrolling, in page order.
const SECTION_IDS = ["hero", "about", "projects", "contact", "work"];

// PillNav renders every link through this: external links open in a new tab.
const NavLink = forwardRef(function NavLink({ href, children, ...props }, ref) {
  const external = /^https?:\/\//.test(href);
  return (
    <a
      ref={ref}
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...props}
    >
      {children}
    </a>
  );
});

// The site's "VK" monogram, as before. The script glyphs are wider than PillNav's
// logo slot, so the text is centred on the bubble itself rather than left-aligned
// in the slot (it overflowed the bubble's right edge), and sized so its whole
// length stays inside the bubble at every angle of the hover spin.
const VK_MARK = (
  <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-[53%] -translate-y-1/2 whitespace-nowrap font-hero-script text-[0.7rem] leading-none text-white">
    VK
  </span>
);

/** The section currently at ~40 % of the viewport height (sections mount in stages). */
const useActiveSection = () => {
  const [active, setActive] = useState("#hero");

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const probe = window.innerHeight * 0.4;
      let current = "#hero";
      for (const id of SECTION_IDS) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= probe) {
          current = `#${id}`;
        }
      }
      setActive((previous) => (previous === current ? previous : current));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return active;
};

const Navbar = () => {
  const activeHref = useActiveSection();

  return (
    <header className="fixed inset-x-0 top-5 z-50">
      <div className="mx-auto flex max-w-7xl justify-center px-4">
        <PillNav
          logo={VK_MARK}
          logoAlt="Vedant Khare, home"
          logoHref="#hero"
          items={NAV_ITEMS}
          activeHref={activeHref}
          linkComponent={NavLink}
          theme="dark"
          layout="split"
          size="lg"
          surface="glass"
          itemStyle="pill"
          hoverEffect="fill"
          indicator="dot"
          className="font-site-default"
        />
      </div>
    </header>
  );
};

export default memo(Navbar);
