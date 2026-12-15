"use client";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { calendarLayout, dateText, inks, paintCalendar } from "./calendar";

// Hover and keyboard navigation change only the old and new tab stops.
// Keep the other days' labels, geometry and event handlers intact.
const DayButton = memo(function DayButton({ cell, active, onSelect }) {
  const inspect = () => onSelect(cell);
  return (
    <button type="button" tabIndex={active ? 0 : -1}
      style={{ left: cell.x, top: cell.y, width: cell.w, height: cell.h }}
      aria-label={dateText(cell.date) + ', ' + cell.count + ' contributions'}
      onPointerEnter={event => { if (event.pointerType !== "touch") inspect(); }}
      onFocus={inspect} onClick={inspect} />
  );
});

export default function CalendarPlate({days, onArtwork, selected, onSelect}) {
  const plate = useRef(null);
  const buttons = useRef(null);
  const [page,setPage] = useState(0);
  const [art,setArt] = useState(null);
  // The artwork also travels as an image URL (the flat plate behind the 3D
  // desk, the Activity loupe). Encoded off the main thread: a 3072px PNG
  // through toDataURL blocked it for ~30 ms (Chrome) to ~95 ms (Safari).
  // Until the new image is ready the previous one stays.
  const shown = useRef({url:null,seq:0});
  useEffect(()=>()=>{if(shown.current.url)URL.revokeObjectURL(shown.current.url)},[]);
  useLayoutEffect(()=>{
    let alive=true, drawn="";
    function measure(){
      const {clientWidth:w,clientHeight:h}=plate.current;
      // A ResizeObserver reports the size it starts with: no second drawing.
      if(!w || !h || drawn===w+"x"+h) return;
      drawn=w+"x"+h;
      const layout=calendarLayout(days,w,h,page);
      const canvas=paintCalendar(layout);
      const next={layout,canvas,url:shown.current.url};
      setArt(next);onArtwork(next);
      onSelect(prev=>layout.cells.find(c=>c.date===prev?.date) || layout.anchor);
      const seq=++shown.current.seq;
      canvas.toBlob(blob=>{
        if(!alive || !blob || seq!==shown.current.seq) return;
        const previous=shown.current.url;
        shown.current.url=URL.createObjectURL(blob);
        const ready={...next,url:shown.current.url};
        setArt(ready);onArtwork(ready);
        // once the new image has replaced it on screen
        if(previous)setTimeout(()=>URL.revokeObjectURL(previous),2000);
      });
    }
    measure();
    const r=new ResizeObserver(measure);r.observe(plate.current);
    return ()=>{alive=false;r.disconnect()};
  },[days,page,onArtwork,onSelect]);

  function keyboard(e){
    const delta={ArrowLeft:-7,ArrowRight:7,ArrowUp:-1,ArrowDown:1}[e.key];
    if(delta===undefined) return;
    e.preventDefault();
    const children=Array.from(buttons.current.children);
    children[Math.max(0,Math.min(children.length-1,children.indexOf(e.target)+delta))]?.focus({preventScroll:true});
  }
  const active=art?.layout.cells.find(c=>c.date===selected?.date);
  return <div className="archive-plate-wrap">
    <div className="ticket-slot" aria-hidden="true"/>
    <div className="archive-plate" ref={plate} aria-label="Daily GitHub contributions">
      <div className="plate-fallback" style={{backgroundImage:art?.url && 'url('+art.url+')'}}>
        {[0,1,2,3].map(i=><i key={i}/>)}
      </div>
      <div className="day-buttons" ref={buttons} role="group" aria-label="Contribution dates. Use the arrow keys to inspect adjacent dates." onKeyDown={keyboard}>
        {art?.layout.cells.map(cell => (
          <DayButton key={cell.date} cell={cell} active={active === cell} onSelect={onSelect} />
        ))}
      </div>
      <span className="ticket-edge" aria-hidden="true" />
    </div>
    <div className="plate-caption">
      <span aria-live="polite">{active && <><b>{dateText(active.date)}</b><i> / </i>{active.count} contribution{active.count===1?"":"s"}</>}</span>
      {art?.layout.pages>1 && <span className="cal-pager">
        <button aria-label="Earlier weeks" disabled={page>=art.layout.pages-1} onClick={()=>setPage(page+1)}><ChevronLeft size={16}/></button>
        <button aria-label="Later weeks" disabled={!page} onClick={()=>setPage(page-1)}><ChevronRight size={16}/></button>
      </span>}
      <span className="level-key">Less {inks.map(c=><i style={{background:c}} key={c}/>)} More</span>
    </div>
  </div>;
}
