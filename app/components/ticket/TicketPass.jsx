"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Github as GithubIcon } from "lucide-react";
import TearTicket from "./TearTicket";
import useRuntimePerformanceMode from "../../hooks/useRuntimePerformanceMode";
import "./TicketPass.css";

const clamp = value => Math.max(0, Math.min(1, value));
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
    let watching = false;
    let previousProgress = null;
    let sizeFrame = 0;
    let gateY = null;
    let lastTouchY = 0;
    let mix = torn.current ? 1 : 0;
    let lastTime = 0;
    let active = false;

    function setActive(next) {
      if (active === next) return;
      active = next;
      root.toggleAttribute("data-active", next);
      if (next) root.setAttribute("data-lenis-prevent", "");
      else {
        root.removeAttribute("data-lenis-prevent");
        from.removeAttribute("style");
        to.removeAttribute("style");
      }
      from.inert = to.inert = next;
    }

    function measure() {
      if (!from.firstElementChild || !to.firstElementChild) return;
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

    function paint(time) {
      frame = 0;
      if (!metrics) return;
      const {travel, scale, stub, pan} = metrics;
      const distance = -rail.getBoundingClientRect().top;
      let p = clamp(distance / travel);
      const inPass = distance > 0 && distance < travel;
      setActive(inPass);
      gateY = inPass ? Math.floor(window.scrollY - distance + travel * 0.5) : null;
      if (inPass && !torn.current && p > 0.5 && previousProgress !== null && previousProgress <= 0.5) {
        // Native touch momentum can continue after the final touchmove.
        window.scrollTo({top: gateY, behavior: "instant"});
        p = 0.5;
      }
      previousProgress = p;
      if (!inPass) {
        stage.inert = true;
        if (p === 0 && torn.current) {
          torn.current = false;
          mix = 0;
          setUsed(false);
        }
        lastTime = 0;
        return;
      }
      // History, anchors and scrollbar jumps can enter the runway from below.
      if (p > 0.51 && !torn.current) {
        torn.current = true;
        mix = 1;
        setUsed(true);
      }
      const dt = lastTime ? Math.min(time - lastTime, 64) : 16;
      lastTime = time;
      if (torn.current) mix = Math.min(1, mix + dt / 420);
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
      stage.inert = p < 0.44 || (torn.current && p > 0.54);
      if (torn.current && mix < 1) schedule();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    // Only intercept a forward gesture that would cross the intact perforation.
    // Reverse scrolling, anchors and the surrounding document remain native.
    function hold(event, delta) {
      if (!active || torn.current || gateY == null || delta <= 0 || event.ctrlKey) return;
      if (window.scrollY + delta < gateY - 1) return;
      if (!event.cancelable) return;
      event.preventDefault();
      if (Math.abs(window.scrollY - gateY) > 1) window.scrollTo({top: gateY, behavior: "instant"});
    }
    function wheel(event) {
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      hold(event, event.deltaY * unit);
    }
    function touchStart(event) { lastTouchY = event.touches[0].clientY; }
    function touchMove(event) {
      if (event.touches.length !== 1) return;
      const y = event.touches[0].clientY;
      hold(event, lastTouchY - y);
      lastTouchY = y;
    }
    function key(event) {
      if (event.defaultPrevented || event.shiftKey || event.metaKey || event.altKey ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
      if (["ArrowDown", "PageDown", " "].includes(event.key)) {
        hold(event, event.key === "ArrowDown" ? 48 : window.innerHeight);
        if (event.defaultPrevented) stubHolder.current?.querySelector('[role="button"]')?.focus({preventScroll:true});
      }
    }
    function listen(on) {
      if (watching === on) return;
      watching = on;
      const method = on ? "addEventListener" : "removeEventListener";
      window[method]("scroll", schedule, {passive: true});
      root[method]("wheel", wheel, {passive: false});
      root[method]("touchstart", touchStart, {passive: true});
      root[method]("touchmove", touchMove, {passive: false});
      window[method]("keydown", key);
      schedule();
    }

    stage.inert = true;
    const sizes = new ResizeObserver(() => {
      cancelAnimationFrame(sizeFrame);
      sizeFrame = requestAnimationFrame(measure);
    });
    sizes.observe(from);
    sizes.observe(to);
    sizes.observe(stage);
    measure();
    const near = new IntersectionObserver(([entry]) => listen(entry.isIntersecting), {rootMargin: "30% 0px"});
    near.observe(rail);
    refresh.current = schedule;
    return () => {
      listen(false);
      cancelAnimationFrame(frame);
      refresh.current = null;
      sizes.disconnect();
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
      <div className="pass-github-run">
        <div id="github" />
        <div className="pass-github" ref={incoming}>{github}</div>
      </div>
    </div>
  );
}
