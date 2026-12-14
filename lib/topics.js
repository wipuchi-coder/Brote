import {defaults,fold,metadata} from '../public/rules.js'

const ai='IA y automatización'
const extra={
  'Programación':'open source, repos, repositorio, repositorios, devops, desarrollador, desarrollo de software, vscode, programador, programadores, developers, coding, developer, webdev, apis, api, flutter, django, mysql, nextjs, angular, npm, nodejs, web development, rustlang, programacion web',
  [ai]:'ia, ai, claude, anthropic, chatgpt, gpt, gemini, codex, n8n, automatiza, automatización, automatizaciones, prompt, prompts, llm, deepseek, copilot, openai, agentes de ia, inteligencia artificial, generative ai, cursor ai, machine learning',
  'Ciberseguridad':'cybersecurity, hacker, hacking, pentesting, seguridad informática, seguridad digital, phishing, malware, ethical hacking, osint',
  'Sistemas operativos y redes':'windows, windows 11, android, powershell, ubuntu, servidores, redes informáticas, macos, cmd, hardware, sistemas operativos',
  'Empleo y desarrollo profesional':'entrevista laboral, hoja de vida, vacantes, linkedin, empleo, cv, trabajo remoto, entrevistas de trabajo, portafolio, curriculum, currículum vitae',
  'Negocios y emprendimiento':'negocios, marketing, ventas, emprendimiento, emprender, emprendedores, ecommerce, negocio, marketing digital',
  'Educación y formación':'cursos, cursos gratis, becas, universidad, certificaciones, certificación, curso, coursera, udemy',
  'Finanzas':'pagos, impuestos, tarjetas, tarjeta de crédito, inversiones, trading, bitcoin, criptomonedas, créditos, deudas',
  'Diseño y creatividad':'capcut, davinci resolve, premiere, lightroom, adobe, after effects, edición de video',
  'Idiomas':'inglés fácil, aprender inglés, inglés online, inglés básico, duolingo',
  'Bienestar':'gym, ejercicios, abdominales, músculos, hipertrofia, proteína, psicología'
}
const generic=new Set('aprender programa app gratis web trabajo video clientes memoria rutina estudio tarjetas disciplina codigo'.split(' '))
const weak={
  'Programación':'programa, app, web', 'Empleo y desarrollo profesional':'trabajo',
  'Diseño y creatividad':'video','Negocios y emprendimiento':'clientes','Educación y formación':'gratis'
}
export const dictionary=Object.fromEntries([...new Set([...Object.keys(defaults),...Object.keys(extra)])].map(name=>{
  const phrases=[name,defaults[name],extra[name],weak[name]].filter(Boolean).join(',').split(',').map(fold)
  return [name,[...new Set(phrases)].filter(p=>p!=='inteligencia artificial'||name===ai)
    .sort((a,b)=>b.length-a.length)]
}))

const compact=s=>fold(s).replaceAll(' ','')
export function scoreTopics({title='',manual=false,category,meta,explicitTags=[],creatorCategory}) {
  if(manual) return {status:'manual',suggestion:category,ranking:[]}
  // La biblioteca histórica no distingue las etiquetas propias de las de la vista previa.
  const tags=new Set([...metadata(title).tags,...(meta?.tags || [])].map(compact))
  const explicit=new Set(explicitTags.map(t=>compact(t.replace(/^#/,''))))
  const words=' '+fold(title.replace(/^.{1,80}?\s+(?:en|on)\s+Instagram\b/iu,' ')
    .replace(/#[\p{L}\p{M}\d_]+/gu,' '))+' '
  const ranking=[]
  for(const [name,phrases] of Object.entries(dictionary)){
    const evidence=[]
    let rest=words
    const seen=new Set()
    if(creatorCategory===name) evidence.push({source:'regla de creador',points:80})
    for(const term of phrases){
      const key=compact(term)
      if(seen.has(key)) continue
      const token=' '+term+' '
      const found=rest.includes(token)
      if(found) {
        // Mantener los límites entre palabras y consumir también repeticiones contiguas.
        rest=rest.replaceAll(token,' | ').replaceAll(token,' | ')
      }
      const tagged=tags.has(key), direct=explicit.has(key)
      if(!direct && !tagged && !found) continue
      seen.add(key)
      const [source,points]=direct?['etiqueta propia',100]:tagged?['hashtag',30]:
        term.includes(' ')?['expresión',40]:generic.has(term)?['genérica',5]:['término',20]
      evidence.push({term,source,points})
    }
    if(evidence.length) ranking.push({name,evidence,points:evidence.reduce((n,e)=>n+e.points,0)})
  }
  ranking.sort((a,b)=>b.points-a.points)
  const [top,next]=ranking
  const status=!top?'sin señal':top.points<20?'débil':next && top.points-next.points<15?'ambigua':'sugerida'
  return {status,suggestion:status==='sugerida'?top.name:null,ranking}
}
