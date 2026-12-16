import {scoreTopics} from './topics.js'
import {previewProbe} from './preview-probe.js'

function decision(text) {
  const {status,suggestion,ranking:[first,second]}=scoreTopics({title:text})
  if(!suggestion) return {level:status}
  const margin=first.points-(second?.points||0)
  return {level:first.points>=40 && margin>=20?'alta':'media',topic:suggestion,
    points:first.points,margin,terms:first.evidence.map(e=>e.term)}
}

const priority=['sin señal','débil','ambigua','media','alta','conflicto']
function merge(old,next) {
  if(!old) return next
  if(old.topic && next.topic && old.topic!==next.topic) return {level:'conflicto'}
  return priority.indexOf(next.level)>priority.indexOf(old.level)?next:old
}

export function simulationProbe(urls,{validation=false}={}) {
  const results=new Map()
  const probe=previewProbe(urls,(url,platform,title,description)=>{
    const next=decision(title+' '+description)
    results.set(url,{platform,...merge(results.get(url),next)})
  })
  return {
    observe:probe.observe,
    // La simulación ordinaria sigue exponiendo únicamente recuentos.
    ...(validation && {suggestions:()=>[...results].filter(([,r])=>r.topic)
      .map(([url,r])=>({url,...r,terms:[...r.terms]}))}),
    totals() {
      const platforms=probe.totals(),topics={},levels={}
      for(const p of Object.values(platforms)) {
        p.alta=p.media=0
        levels.ausente=(levels.ausente||0)+p.total-p.seen
        levels.sinTexto=(levels.sinTexto||0)+p.seen-p.content
      }
      for(const {platform,level,topic} of results.values()) {
        levels[level]=(levels[level]||0)+1
        if(!topic) continue
        platforms[platform][level]++
        topics[topic]??={alta:0,media:0}
        topics[topic][level]++
      }
      return {levels,topics,platforms}
    }
  }
}
