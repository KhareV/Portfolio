import Image from "next/image";
import { ArrowUpRight, Github } from "lucide-react";
import { selectedProjects as projects } from "../../constants";

export default function ProjectDesk({active,choose}){
  const project=projects[active];
  return <div className="project-landing">
    <section className="project-composition" aria-label="Selected Work">
      <div className="work-copy" aria-live="polite">
        <h2>Selected Work</h2>
        <h3>{project.name}</h3><em>{project.subtitle}</em>
        <p>{project.desc}</p>
        <a className="project-action" href={project.href} target="_blank" rel="noreferrer"><Github size={16}/> Open project <ArrowUpRight size={16}/></a>
      </div>
      <div className="crt-position" role="img" aria-label={project.name + " landing-page concept. " + project.previewDescription}>
        <div className="crt-fallback"><div><Image unoptimized src={project.preview} alt="" width={1200} height={900} /></div><i/></div>
      </div>
      <div className="disk-rack" role="group" aria-label="Select a project disk">
        {projects.map((p,i)=><button key={p.href} aria-pressed={active===i} onClick={()=>choose(i)} type="button" style={{"--plastic":p.color}} aria-label={p.diskLabel ? `Load ${p.diskLabel}, ${p.name}` : `Load ${p.name}`}>
          <span className="disk-art" aria-hidden="true"><i/><b>{p.diskLabel || p.name}</b></span>
          <span className="bay-label">{p.diskLabel || p.name}</span>
        </button>)}
        <span className="blank-bay" aria-hidden="true"><span className="disk-art disk-art--blank" style={{"--plastic":"#c9ccc8"}}><i/><b>yours?</b></span><span className="bay-label">yours?</span></span>
      </div>
      <div className="project-notes"><strong>Project note</strong><span>{project.note}</span><strong>Stack</strong><ul>{project.stack.map(tech=><li key={tech}>{tech}</li>)}</ul></div>
    </section>
  </div>
}
