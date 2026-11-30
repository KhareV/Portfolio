export const inks = ["#345c43", "#528656", "#79ab60", "#abce70", "#d5ee8b"];
// One formatter per set of options: building an Intl.DateTimeFormat costs far
// more than formatting with one, and the plate labels every day it shows.
const formatters = new Map();
const DAY = {day:"numeric", month:"short", year:"numeric"};
export const dateText = (date, options = DAY) => {
  const key = JSON.stringify(options);
  let format = formatters.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat("en-GB", {...options, timeZone:"UTC"});
    formatters.set(key, format);
  }
  return format.format(new Date(date));
};

export function calendarLayout(days, width, height, page = 0) {
  const offset = new Date(days[0][0]).getUTCDay();
  const weeks = Math.ceil((days.length + offset) / 7);
  const visible = width < 540 ? Math.min(16, weeks) : weeks;
  const start = Math.max(0, weeks - visible * (page + 1));
  const x = width < 540 ? 39 : Math.max(68, width * .059);
  const step = (width - x - (width < 540 ? 23 : 38)) / visible;
  const row = Math.min(step, (height - 76) / 7);
  const y = (height - row * 7) * .66;
  const cells = days.flatMap(([date,count,level], i) => {
    const week = Math.floor((i + offset) / 7) - start;
    if (week < 0 || week >= visible) return [];
    return [{date, count, level, week, x:x + week * step, y:y + ((i + offset) % 7) * row, w:step, h:row}];
  });
  const center = width * .438;
  const anchor = cells.reduce((best, c) => {
    const score = d => (d.count>0 ? 500 : 0) + d.level * 2 - Math.abs(d.x - center) / step - Math.abs(d.y + row / 2 - height * .53) / row * .5;
    return !best || score(c) > score(best) ? c : best;
  }, null);
  return {width,height,cells,x,y,row,step,visible,anchor,pages:Math.ceil(weeks / visible)};
}

export function paintCalendar(layout) {
  const {width:w,height:h,cells,x,y,row,step} = layout;
  const c = document.createElement("canvas");
  const ratio = Math.min(3, 3072 / w);
  c.width = Math.round(w * ratio); c.height = Math.round(h * ratio);
  const ctx = c.getContext("2d");
  ctx.scale(c.width / w,c.height / h);
  const bg = ctx.createLinearGradient(0,0,w,h);
  bg.addColorStop(0,"#234d3c"); bg.addColorStop(.36,"#113b2a"); bg.addColorStop(.7,"#123324"); bg.addColorStop(1,"#08261d");
  ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);
  // Transmitted window light gathers along the polished lower edge.
  const edge=ctx.createLinearGradient(0,h*.8,0,h);
  edge.addColorStop(0,"#8dde8a00"); edge.addColorStop(.94,"#8dde8a15"); edge.addColorStop(1,"#bcf79d76");
  ctx.fillStyle=edge; ctx.fillRect(0,0,w,h);
  ctx.fillStyle="#f8edd5";
  ctx.font = 'italic '+(w<540?16:21)+'px Georgia';ctx.fillText("Contribution history",x,30);
  ctx.font='10px monospace';ctx.textAlign="right";ctx.fillStyle="#d0d9bf";
  ctx.fillText(dateText(cells[0].date,{month:"short",year:"numeric"}).toUpperCase()+" – "+dateText(cells.at(-1).date,{month:"short",year:"numeric"}).toUpperCase(),w-(w<540?23:38),29);
  ctx.font=(w<540?10:12)+"px Georgia";
  ["S","M","T","W","T","F","S"].forEach((d,i)=>{
    ctx.fillText(w<540?d:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][i],x-10,y+(i+.72)*row);
  });
  ctx.textAlign="left";
  let lastMonth=null, lastX=-100;
  for(const cell of cells){
    const month=cell.date.slice(0,7);
    if(month!==lastMonth && cell.x-lastX>(w<540?37:32) && cell.x<w-50){
      ctx.fillStyle="#e4dfc5";ctx.fillText(dateText(cell.date,{month:"short"}),cell.x,y-8);
      lastMonth=month;lastX=cell.x;
    }
    const gap=Math.min(step,row)*.17;
    ctx.fillStyle=inks[cell.level];ctx.fillRect(cell.x+.5,cell.y+.5,step-gap,row-gap);
    ctx.fillStyle="#ffffff13";ctx.fillRect(cell.x+.5,cell.y+.5,step-gap,.65);
  }
  return c;
}
