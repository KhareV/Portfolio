import Image from "next/image";
import { ArrowUpRight, Github } from "lucide-react";
import { myProjects } from "../../constants";
// Contributions documented elsewhere on the site (constants, achievements).
const notes={MedWe:"Led the team to Smart India Hackathon finalist status."};
export const projects = myProjects.map((p,i)=>{
  const [name,subtitle]=p.title.split(/\s*-\s*/,2);
  return {...p,name,subtitle,note:notes[name],preview:'/archive/project-'+(i+1)+'.webp',color:["#617153","#bb7858","#5c6d80","#967a95","#a88b53"][i]};
});

export default function ProjectDesk({active,choose}){
  const project=projects[active];
  return <div className="project-landing">
    <section className="project-composition" aria-label="Selected Work">
      <div className="work-copy" aria-live="polite">
        <h2>Selected Work</h2>
        <h3>{project.name}</h3>{project.subtitle && <em>{project.subtitle}</em>}
        <p>{project.desc}</p>
        <a className="project-action" href={project.href} target="_blank" rel="noreferrer"><Github size={16}/> Open project <ArrowUpRight size={16}/></a>
      </div>
      <div className="crt-position" role="img" aria-label={project.name+" project preview"}>
        <div className="crt-fallback"><div><Image unoptimized src={project.preview} alt="" width={900} height={600} /></div><i/></div>
      </div>
      <div className="disk-rack" role="group" aria-label="Select a project disk">
        {projects.map((p,i)=><button key={p.href} aria-pressed={active===i} onClick={()=>choose(i)} type="button" style={{"--plastic":p.color}} aria-label={'Load '+p.name}>
          <span className="disk-art" aria-hidden="true"><i/><b>{p.name}</b></span>
          <span className="bay-label">{p.name}</span>
        </button>)}
        <span className="blank-bay" aria-hidden="true"><span className="disk-art disk-art--blank" style={{"--plastic":"#c9ccc8"}}><i/><b>yours?</b></span><span className="bay-label">yours?</span></span>
      </div>
      <div className="project-notes">{project.note && <><strong>Project note</strong><span>{project.note}</span></>}<strong>Stack</strong><ul>{project.tags.map(t=><li key={t.name}>{t.name}</li>)}</ul></div>
    </section>
  </div>
}
