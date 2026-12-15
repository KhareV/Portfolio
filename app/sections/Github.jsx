"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {ArrowUpRight, Github as GitIcon} from "lucide-react";
import useGithubData from "./github/useGithubData";
import CalendarPlate from "../components/archive/CalendarPlate";
import RepositoryIndex from "../components/archive/RepositoryIndex";
import { selectedProjects as projects } from "../constants";
import ProjectDesk from "../components/archive/ProjectDesk";
import snapshot from "../components/archive/calendar.snapshot.json";
import repoSnapshot from "../components/archive/repos.snapshot.json";
import ledgerSnapshot from "../components/archive/leetcode.snapshot.json";
import { isLedger } from "../lib/leetcodeStats";
import "../components/archive/desk.css";

export default function Github(){
  const root=useRef(null), controller=useRef(null), artwork=useRef(null);
  const [calendar,setCalendar]=useState(snapshot),[art,setArt]=useState(null);
  const [ledger,setLedger]=useState(ledgerSnapshot);
  const [selected,setSelected]=useState(null),[active,setActive]=useState(0);
  const activeRef=useRef(0), motion=useRef(false);
  const data=useGithubData(repoSnapshot);
  const archive=data.user ? data : {...repoSnapshot,username:data.username};
  const commit=useCallback(i=>{activeRef.current=i;setActive(i)},[]);
  // The desk re-uploads its texture only for a new drawing, not when the same
  // drawing's image URL arrives.
  const onArtwork=useCallback(next=>{const fresh=artwork.current?.canvas!==next.canvas;artwork.current=next;setArt(next);if(fresh)controller.current?.setCalendar(next)},[]);
  useEffect(()=>{
    const abort=new AbortController();
    const key="kharev-contribution-calendar";
    let latest=snapshot;
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved?.asOf>=snapshot.asOf && Array.isArray(saved.days) && saved.days.length>=350 &&
        saved.days.every(d=>Array.isArray(d) && /^\d{4}-\d{2}-\d{2}$/.test(d[0]) && Number.isInteger(d[1]) && d[1]>=0 && Number.isInteger(d[2]) && d[2]>=0 && d[2]<=4)){
        latest=saved;setCalendar(saved);
      }
    }catch { /* Storage is optional. */ }
    fetch("/api/contributions",{signal:abort.signal}).then(r=>r.ok?r.json():null).then(next=>{
      if(next?.days?.length && next.asOf>=latest.asOf){
        setCalendar(next);
        try { localStorage.setItem(key,JSON.stringify(next)) }catch { /* Private browsing. */ }
      }
    }).catch(()=>{});
    // LeetCode is read on the server (it refuses browsers) and cached there.
    fetch("/api/leetcode",{signal:abort.signal}).then(r=>r.ok?r.json():null).then(next=>{
      if(isLedger(next) && next.asOf>=ledgerSnapshot.asOf)setLedger(next);
    }).catch(()=>{});
    return ()=>abort.abort();
  },[]);
  useEffect(()=>{
    const el=root.current;
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    let generation=0, near=false, loading=false;
    function stop(){
      generation++;loading=false;controller.current?.dispose();controller.current=null;
      el.removeAttribute("data-scene");
    }
    async function start(){
      motion.current=media.matches;
      if(media.matches){stop();return}
      if(!near || controller.current || loading)return;
      const run=++generation;
      loading=true;
      try {
        const {createDesk}=await import("../components/archive/scene");
        if(run!==generation)return;
        const desk=await createDesk(el,projects,activeRef.current,commit,stop);
        if(run!==generation){desk.dispose();return}
        controller.current=desk;
        if(artwork.current)desk.setCalendar(artwork.current);
        // Building the plate's edge and sizing the full-screen canvas are each
        // a few milliseconds of main-thread work: keep them in separate frames.
        // setCalendar uploads the plate texture in the next frame; mount after it.
        for(let i=0;i<2;i++)await new Promise(requestAnimationFrame);
        if(run!==generation)return;
        desk.mount();
      }catch{if(run===generation)stop()}
      finally{if(run===generation)loading=false}
    }
    // Start as About arrives, before the sticky ticket brings the desk
    // into the viewport and starts the first calendar frame.
    const observer=new IntersectionObserver(([entry])=>{near=entry.isIntersecting;if(near)start()},{rootMargin:"140% 0px 200%"});
    observer.observe(el);media.addEventListener("change",start);
    return ()=>{observer.disconnect();media.removeEventListener("change",start);stop()};
  },[commit]);
  function choose(i){if(controller.current && !motion.current)controller.current.select(i);else commit(i)}
  const base='https://github.com/'+data.username;
  const metrics=[["Repositories",archive.user.public_repos,"repositories"],["Stars",archive.totalStars,"repositories"],["Followers",archive.user.followers,"followers"],["Following",archive.user.following,"following"]];
  return <div className="archive-desk" ref={root}>
    <div className="desk-light" aria-hidden="true"/>
    <div className="optics-rail" aria-hidden="true"><div className="optics-stage"/></div>
    <div className="archive-reading">
      <header className="archive-mast">
        <h2>The Code Archive</h2>
        <div className="archive-byline">{archive.user.name || "Vedant Khare"} <i>/</i> <a href={base} target="_blank" rel="noreferrer"><GitIcon size={16}/> github.com/{data.username} <ArrowUpRight size={13}/></a></div>
        <div className="profile-totals">{metrics.map(([label,value,tab])=><a key={label} href={base+'?tab='+tab} target="_blank" rel="noreferrer"><b>{value}</b>{label}</a>)}</div>
      </header>
      <CalendarPlate days={calendar.days} onArtwork={onArtwork} selected={selected} onSelect={setSelected}/>
      <RepositoryIndex data={archive} art={art} selected={selected} calendar={calendar} ledger={ledger}/>
    </div>
    <div className="archive-travel" aria-hidden="true"/>
    {/* The desk is sticky while the room goes dark; anchors target its resting place. */}
    <div id="projects" className="projects-anchor"/>
    <ProjectDesk active={active} choose={choose}/>
    <div className="dusk-travel" aria-hidden="true"/>
  </div>
}
