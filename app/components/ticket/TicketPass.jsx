"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Github as GithubIcon } from "lucide-react";
import TearTicket from "./TearTicket";
import useRuntimePerformanceMode from "../../hooks/useRuntimePerformanceMode";

import "./TicketPass.css";

const clamp = value => Math.max(0, Math.min(1, value));
// Pass progress up to which About still sits at ~98% of its size.
const ABOUT_USABLE = 0.05;
function ease(start, end, value) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}

export default function TicketPass({ about, github }) {
  const host = useRef(null);
  const track = useRef(null);
  const desk = useRef(null);
  const outgoing = useRef(null);
  const incoming = useRef(null);
  const stubHolder = useRef(null);
  const refresh = useRef(null);
  const flight = useRef(null);
  const torn = useRef(false);
  const [used, setUsed] = useState(false);
  const [size, setSize] = useState(null);
  const { prefersReducedMotion: staticMode } = useRuntimePerformanceMode();

  useLayoutEffect(() => {
    if (staticMode) return;
    const root = host.current;
    const rail = track.current;
    const stage = desk.current;
    const from = outgoing.current;
    const to = incoming.current;
    let metrics;
    let frame = 0;
    let sizeFrame = 0;
    let mix = 0;
    let active = false;
    let edge;
    let slot;

    function setActive(next) {
      if (active === next) return;
      active = next;
      root.toggleAttribute("data-active", next);
      if (!next) {
        // Clear only what this pass writes: the paper transition keeps its
        // own state (a reserved height) on the same About wrapper.
        for (const element of [from, to])
          for (const property of ["transform", "transform-origin", "clip-path", "opacity"])
            element.style.removeProperty(property);
      }
      to.inert = next;
      if (!next) {
        from.inert = false;
        root.removeAttribute("data-about-live");
      }
    }

    // The Home-to-About paper pins About in front of its room while it lands;
    // the ticket waits until About is back in the page flow.
    const paperHoldsAbout = () => from.hasAttribute("data-holds-paper");

    function measure() {
      if (!from.firstElementChild || !to.firstElementChild) return;
      if (paperHoldsAbout()) return;
      root.dataset.enhanced = "";
      const w = stage.clientWidth;
      const v = stage.clientHeight;
      if (!w || !v) return;
      const stub = Math.round(Math.min(142, w * 0.23));
      const art = Math.round(Math.min(450, w * 0.44, (v - 116) * w / v * 0.82));
      const body = art + 28;
      const height = Math.round(art * v / w) + 64;
      metrics = { scale: art / w, stub, travel: rail.offsetHeight - v, pan: Math.max(0, from.offsetHeight - v) };
      root.style.setProperty("--source-height", from.offsetHeight + "px");
      root.style.setProperty("--destination-height", to.offsetHeight + "px");
      root.style.setProperty("--window-height", window.innerHeight + "px");
      setSize(prev => prev?.width === body + stub && prev.height === height && prev.stub === stub
        ? prev : {width: body + stub, height, stub});
      schedule();
    }

    function paint() {
      frame = 0;
      if (!metrics) return;
      const {travel, scale, stub, pan} = metrics;
      const distance = -rail.getBoundingClientRect().top;
      const p = clamp(distance / travel);
      const inPass = distance > 0 && distance < travel && !paperHoldsAbout();
      setActive(inPass);
      // About (and its contact card at the very bottom) stays usable until it
      // has visibly begun to shrink into the ticket.
      const aboutInert = inPass && p > ABOUT_USABLE;
      if (from.inert !== aboutInert) from.inert = aboutInert;
      root.toggleAttribute("data-about-live", inPass && !aboutInert);
      if (!inPass) {
        stage.inert = true;
        if (p === 0 && torn.current) {
          torn.current = false;
          setUsed(false);
        }
        return;
      }
      // The original stub can still be pulled. Scrolling also carries it across
      // the perforation, then into the slot on the destination light table.
      mix = torn.current ? 1 : ease(.44,.58,p);
      const reveal = ease(0, 1, mix) * ease(0.34, 0.44, p);
      const shrink = ease(0, 0.44, p);
      const grow = ease(0.5, 1, p);
      const pocket = shrink * (1 - grow);
      // Scale around the last visible About viewport and the first GitHub viewport.
      const zoom = 1 + (scale - 1) * pocket;
      const shiftX = -stub / 2 * pocket * (1 - reveal);
      const shiftY = -18 * pocket;
      const shiftAbout = pan * ease(0.22, 0.44, p);
      const radius = 8 * pocket / zoom;
      from.style.transformOrigin = `50% calc(100% - var(--pass-height) / 2 - ${shiftAbout}px)`;
      from.style.transform = `translate3d(${shiftX}px, ${shiftY + shiftAbout}px, 0) scale(${zoom})`;
      from.style.clipPath = `inset(${pan - shiftAbout}px 0 ${shiftAbout}px round ${radius}px)`;
      to.style.transform = `translate3d(${shiftX}px, ${shiftY}px, 0) scale(${zoom})`;
      to.style.clipPath = `inset(0 0 max(0px, calc(100% - var(--pass-height))) round ${radius}px)`;
      from.style.opacity = 1 - reveal;
      to.style.opacity = reveal;
      stubHolder.current.style.transform = `translateX(${stub / 2 * reveal}px)`;
      stubHolder.current.style.opacity = ease(0.14, 0.41, p) * (1 - ease(0.51, 0.82, p));
      // The stub flies to the slot behind the light table's top edge, then
      // slides down into it: the part below the slot lip is clipped away.
      // The archive can remount after a chunk retry: never hold a detached node.
      if (!slot?.isConnected) slot = to.querySelector(".ticket-slot");
      if (!edge?.isConnected) edge = to.querySelector(".ticket-edge");
      const dock = ease(.46,.8,p);
      const seated = ease(.8,.95,p);
      const part = slot && dock > 0 && seated < 1 && stubHolder.current.querySelector(".tear-ticket__stub");
      if (part) {
        const end = slot.getBoundingClientRect();
        const rect = part.getBoundingClientRect();
        const scale = 1 + (end.width / rect.width * .86 - 1) * dock;
        const tall = rect.height * scale;
        const lip = end.top + end.height / 2;
        const x = rect.left + (end.left + end.width / 2 - rect.width / 2 - rect.left) * dock;
        const rest = lip + seated * tall - rect.height / 2 - tall / 2;
        const y = rect.top + (rest - rect.top) * dock - Math.sin(dock * Math.PI) * 30;
        Object.assign(flight.current.style, {
          width: rect.width + "px", height: rect.height + "px",
          transform: `translate3d(${x}px,${y}px,0) rotate(${Math.sin(dock * Math.PI) * 14}deg) scale(${scale})`,
          clipPath: `inset(0 0 ${seated * 100}% 0 round 7px)`,
          opacity: "1"
        });
      } else flight.current.style.opacity = "0";
      root.toggleAttribute("data-docking", dock > 0);
      // Only the glint changes. Inheriting this across both pages forces a
      // style recalculation for every calendar button and repository row.
      edge?.style.setProperty("--edge-sweep", String(ease(.86,.995,p)));
      stage.inert = p < .38 || dock > 0;
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    stage.inert = true;
    const sizes = new ResizeObserver(() => {
      cancelAnimationFrame(sizeFrame);
      sizeFrame = requestAnimationFrame(measure);
    });
    sizes.observe(from);
    sizes.observe(to);
    sizes.observe(stage);
    // Re-measure as soon as the paper transition hands About back.
    const handoff = new MutationObserver(() => {
      cancelAnimationFrame(sizeFrame);
      sizeFrame = requestAnimationFrame(measure);
    });
    handoff.observe(from, {attributes: true, attributeFilter: ["data-holds-paper"]});
    measure();
    const near = new IntersectionObserver(([entry]) => {
      window.removeEventListener("scroll", schedule);
      if (entry.isIntersecting) window.addEventListener("scroll", schedule, {passive:true});
      schedule();
    }, {rootMargin: "40% 0px"});
    near.observe(rail);
    refresh.current = schedule;
    return () => {
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
      refresh.current = null;
      sizes.disconnect();
      handoff.disconnect();
      cancelAnimationFrame(sizeFrame);
      near.disconnect();
      setActive(false);
      delete root.dataset.enhanced;
      stage.inert = true;
    };
  }, [staticMode]);

  function tear() {
    torn.current = true;
    setUsed(true);
    refresh.current?.();
  }

  return (
    <div className="ticket-pass" ref={host}>
      <div className="pass-about-run">
        <div className="pass-about" ref={outgoing}>{about}</div>
      </div>
      <div className="pass-track" ref={track}>
        <div className="pass-desk" ref={desk}>
          <div className="pass-stock" ref={stubHolder} style={{ width: size?.width }}>
            {size && !staticMode && <TearTicket
              width={size.width} height={size.height} stubSize={size.stub}
              rotate={0} tilt={false} recenter={false} radius={13}
              holes={12} holeSize={4} notch={6} roughness={0.65}
              background="#f8f4e9" color="#303d35" stubBackground="#254b41"
              borderColor="#6b766b66" torn={used} onTear={tear}
              ariaLabel="Tear ticket to open GitHub Stats"
              stub={<div className="pass-stub-ink">
                <GithubIcon size={21} aria-hidden="true" />
                <span>GitHub<br/>Stats</span>
                <small>Pull to tear <ArrowUpRight size={13} aria-hidden="true"/></small>
              </div>}
            >
              <div className="pass-imprint">
                <span>{used ? "GitHub Stats" : "Vedant Khare"}</span>
                {used ? <small>Scroll <ArrowDown size={11}/></small> : <i aria-hidden="true" />}
              </div>
            </TearTicket>}
          </div>
        </div>
      </div>
      <div className="pass-flight" ref={flight} aria-hidden="true"><div className="pass-stub-ink"><GithubIcon size={21}/><span>GitHub<br/>Stats</span><small>Vedant Khare</small></div></div>
      <div className="pass-github-run">
        <div id="github" />
        <div className="pass-github" ref={incoming}>{github}</div>
      </div>
    </div>
  );
}
