import { useState } from "react";
import { ArrowUpRight, Star } from "lucide-react";
import { dateText } from "./calendar";
import ProblemLedger from "./ProblemLedger";
const palette=["#315d49","#ae8747","#a95d41","#616d82","#81946b","#6f5856","#afa496"];

export default function RepositoryIndex({data,art,selected,calendar,ledger}) {
  const [page,setPage]=useState(0);
  const {repos,langData,user,totalStars,cachedAt}=data;
  const rows=4, first=Math.min(Math.max(0,Math.ceil(repos.length/rows)-1),page)*rows;
  const scale=4.5;
  const lens=art?.url && selected ? {
    backgroundImage:'url('+art.url+')',backgroundSize:art.layout.width*scale+'px '+art.layout.height*scale+'px',
    backgroundPosition:'calc(50% + '+((art.layout.width/2-selected.x-selected.w/2)*scale)+'px) calc(50% + '+((art.layout.height/2-selected.y-selected.h/2)*scale)+'px)'
  }:{};
  const stars=[0,1,2,3,4,5].map(i=>repos.filter(r=>Math.min(5,r.stargazers_count)===i).length);
  return <div className="archive-index">
    <div className="repo-columns"><div className="repo-list">
      <h3>Repository index</h3>
      <div className="repo-head"><span>Repository</span><span>Language</span><span>Stars</span><span>Updated</span></div>
      {repos.slice(first,first+rows).map(r=><a className="repo-row" href={r.html_url} target="_blank" rel="noreferrer" key={r.id}>
        <span><strong>{r.name.replaceAll("-"," ")}</strong>{r.description && <small>{r.description}</small>}</span>
        <span>{r.language || "—"}</span><span><Star size={12}/> {r.stargazers_count}</span><span>{r.updated_at ? dateText(r.updated_at,{month:"short",year:"2-digit"}):"—"} <ArrowUpRight size={12}/></span>
      </a>)}
      <div className="repo-pages"><span>{first+1}–{Math.min(first+rows,repos.length)} of {repos.length}</span>
        <button disabled={!first} onClick={()=>setPage(page-1)}>Previous</button><button disabled={first+rows>=repos.length} onClick={()=>setPage(page+1)}>Next</button></div>
    </div>
    <aside className="inspection"><div className="loupe"><div style={lens}/></div><div><h3>Activity</h3><p>Inspect a square<br/>for its daily count.</p>{selected && <small>{dateText(selected.date)}<br/>{selected.count} contribution{selected.count===1?"":"s"}</small>}</div></aside></div>
    <div className="archive-notes">
      <section><h3>Languages</h3><div className="language-bar">{langData.map((l,i)=><i key={l.name} style={{flex:l.count,background:palette[i]}}/>)}</div>
      <ul className="language-key">{langData.map((l,i)=><li key={l.name}><i style={{background:palette[i]}}/>{l.name} <b>{l.pct}%</b></li>)}</ul></section>
      <section><h3>Star distribution</h3><div className="star-bars">{stars.map((v,i)=><div key={i}><b>{v}</b><i style={{height:2+v/Math.max(1,...stars)*48}}/><small>{i}{i===5?"+":""}★</small></div>)}</div></section>
      <section className="archive-highlight"><h3>Most starred</h3>{repos[0] && <a href={repos[0].html_url} target="_blank" rel="noreferrer">{repos[0].name.replaceAll("-"," ")} <ArrowUpRight size={15}/></a>}
      <p>{repos[0]?.stargazers_count} of {totalStars} stars across {user?.public_repos} public repositories.</p></section>
    </div>
    {ledger && <ProblemLedger ledger={ledger}/>}
    <footer className="archive-colophon"><span>Repository record · {dateText(cachedAt)}</span>{ledger && <span>Problem ledger · {dateText(ledger.asOf)}</span>}<span>Calendar · {dateText(calendar.asOf)}</span></footer>
  </div>
}
