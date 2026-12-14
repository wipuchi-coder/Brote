export const pending = 'Por clasificar'
export const defaults = {
  'Programación': 'python, javascript, código, programar, programación, react, html, css, git, github, docker, linux, sql, desarrollo web, backend, frontend, java, algoritmos, excel, software, unity, c++, typescript',
  'Idiomas': 'inglés, english, idiomas, pronunciación, vocabulary, speaking, francés, gramática, vocabulario, phrasal verbs',
  'Finanzas': 'ahorro, ahorrar, inversión, inversiones, presupuesto, dinero, finanzas, interés compuesto, contabilidad',
  'Diseño y creatividad': 'diseño, figma, edición, ilustración, photoshop, fotografía, dibujo, canva, blender, tipografía, composición, creatividad',
  'Productividad': 'hábitos, productividad, estudio, memoria, aprender, pomodoro, disciplina, concentración, organización, notion, procrastinación',
  'Ciencia y tecnología': 'ciencia, tecnología, física, química, electrónica, astronomía, matemáticas, robótica, inteligencia artificial, arduino',
  'Bienestar': 'salud, ejercicio, bienestar, entrenamiento, movilidad, gimnasio, nutrición, descanso, meditación, rutina, fitness',
  'Cocina': 'cocina, recetas, receta, cocinar, postre, pasta, ingredientes, repostería, panadería'
}

const clean = text => text.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu,'')
export const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()
export function classify(text, rules) {
  const words = ' '+fold(text.replace(/#/g,' '))+' '
  const tags = new Set([...text.matchAll(/#([\p{L}\d_+]+)/gu)].map(m=>fold(m[1])))
  let best = 0, category = pending
  for (const [name,keys] of Object.entries(rules)) {
    const phrases = new Set([fold(name),...keys.split(',').map(fold)])
    let points = 0
    for (const phrase of phrases) {
      if (phrase && tags.has(phrase)) points += 1000
      else if (phrase && words.includes(' '+phrase+' ')) points++
    }
    if (points > best) { category = name; best = points }
  }
  return category
}

// Separa mensajes de Android y iOS. El remitente no aporta contexto al tema.
const prefix = /^\s*\[?\d{1,4}[./-]\d{1,2}[./-]\d{1,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?\s*m\.?)?\]?\s*(?:-\s*)?(?:[^:\n]{1,100}:\s+)?/iu
export function parseExport(text) {
  const lines = clean(text).split(/\r?\n/)
  const blocks = []
  let current
  for (const line of lines) {
    const header = line.match(prefix)
    if (header) {
      if (current !== undefined) blocks.push(current)
      current = line.slice(header[0].length)
    } else if (current !== undefined) current += '\n'+line
    else blocks.push(line)
  }
  if (current !== undefined) blocks.push(current)
  return blocks.flatMap(s=>extract(s))
}

export function creatorIdentity({handle,creator}) {
  if(handle) return {key:'ig:'+handle.toLowerCase(),label:'@'+handle.toLowerCase()}
  const name=creator?.normalize('NFC').trim().replace(/\s+/g,' ')
  if(!name || !/[\p{L}\d]/u.test(name) || /^(?:instagram|log in|inicia sesión|ver esta publicación)$/iu.test(name)) return null
  return {key:'name:'+name.toLowerCase(),label:name}
}

export function metadata(text, handle='') {
  const creator=clean(text).match(/^(.{1,80}?)\s+(?:en|on)\s+Instagram\b/iu)?.[1]?.trim() || ''
  const tags=[...text.normalize('NFC').matchAll(/#([\p{L}\p{M}\d_]{1,64})(?![\p{L}\p{M}\d_])/gu)]
    .map(m=>m[1].toLowerCase())
  return {creator,handle,tags:[...new Set(tags)].slice(0,30)}
}

export function extract(text, preview='') {
  const reels = []
  const stripped = clean(text).replace(/(?:^|[\s(<\[¿¡"'«])((?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/+(?:[\w.]{1,30}\/+)?(?:reels?|p|tv)\/+(?:[a-zA-Z0-9_-]|%[a-f0-9]{2}){3,80}\/*(?=[\s,;.!?&#)>\]"'»]|$)(?:[?#][^\s]*)?)/gi, (_,raw)=>{
    const url = new URL(/^https?:/i.test(raw)?raw:'https://'+raw)
    const parts = url.pathname.split('/').filter(Boolean)
    const id = parts.pop().replace(/%([a-f0-9]{2})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16)))
    if(!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) return ' '
    const kind = parts.pop().toLowerCase().replace(/^reels$/,'reel')
    const share = parts.at(-1)?.toLowerCase() === 'share'
    const handle = share ? '' : parts.at(-1)?.toLowerCase() || ''
    const path = (share?'share/':'')+kind+'/'+id+'/'
    reels.push({handle,code:(share?'share:':'')+id,url:'https://www.instagram.com/'+path})
    return ' '
  })
  const context = (stripped+' '+preview).replace(/https?:\/\/\S+/gi,' ').replace(/\s+/g,' ').replace(/^[,.;:!()\s-]+|[\s()]+$/g,'').trim()
  return reels.map(({handle,...item})=>({...item,title:context.slice(0,240),meta:metadata(context,handle)}))
}
