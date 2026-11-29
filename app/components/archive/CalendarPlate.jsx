"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { calendarLayout, dateText, inks, paintCalendar } from "./calendar";

export default function CalendarPlate({days, onArtwork, selected, onSelect}) {
  const plate = useRef(null);
  const buttons = useRef(null);
  const [page,setPage] = useState(0);
  const [art,setArt] = useState(null);
  useLayoutEffect(()=>{
    function measure(){
      const {clientWidth:w,clientHeight:h}=plate.current;
      if(!w || !h) return;
      const layout=calendarLayout(days,w,h,page);
      const canvas=paintCalendar(layout);
      const next={layout,canvas,url:canvas.toDataURL()};
      setArt(next);onArtwork(next);
      onSelect(prev=>layout.cells.find(c=>c.date===prev?.date) || layout.anchor);
    }
    measure();
    const r=new ResizeObserver(measure);r.observe(plate.current);return ()=>r.disconnect();
  },[days,page,onArtwork,onSelect]);

  const inspect=(cell)=>onSelect(cell);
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
      <div className="plate-fallback" style={{backgroundImage:art && 'url('+art.url+')'}}>
        {[0,1,2,3].map(i=><i key={i}/>)}
      </div>
      <div className="day-buttons" ref={buttons} role="group" aria-label="Contribution dates. Use the arrow keys to inspect adjacent dates." onKeyDown={keyboard}>
        {art?.layout.cells.map(c=><button key={c.date} type="button" tabIndex={active?.date===c.date?0:-1}
          style={{left:c.x,top:c.y,width:c.w,height:c.h}} aria-label={dateText(c.date)+', '+c.count+' contributions'}
          onPointerEnter={e=>{if(e.pointerType!=="touch")inspect(c)}} onFocus={()=>inspect(c)} onClick={()=>inspect(c)} />)}
      </div>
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
