import {linksOnly,metadata} from '../public/rules.js'

const bits={seen:1,matched:2,title:4,description:8,tags:16,creator:32,content:64,unverified:128}
function useful(value) {
  return typeof value==='string' && value.length<=8192 && /[\p{L}\p{N}]/u.test(value)
    && !/^(?:instagram|youtube|https?:\/\/\S+|inicia sesión|log in)$/iu.test(value.trim()) ? value.trim() : ''
}
export function previewProbe(urls,onText) {
  const groups=new Map()
  for(const url of urls) {
    const u=new URL(url)
    const kind=u.hostname==='www.youtube.com'?'YouTube':
      u.hostname!=='www.instagram.com'?'Otros':u.pathname.startsWith('/reel/')?'Reels':'Publicaciones'
    if(!groups.has(kind)) groups.set(kind,new Map())
    groups.get(kind).set(url,0)
  }
  return {
    observe(body,links) {
      if(links.length!==1) return
      const url=links[0].url
      const [platform,group]=[...groups].find(([,g])=>g.has(url))||[]
      if(!group) return
      let mask=group.get(url)|bits.seen
      const card=body?.extendedTextMessage
      if(card) {
        const match=linksOnly(card.matchedText)
        if(match.length===1 && match[0].url===url && card.matchedText.trim().split(/\s+/).length===1) {
          mask|=bits.matched
          const title=useful(card.title), description=useful(card.description)
          if(title) mask|=bits.title
          if(description) mask|=bits.description
          if(title||description) {
            mask|=bits.content
            onText?.(url,platform,title,description)
          }
          if(metadata(title).creator) mask|=bits.creator
          if(metadata(title+' '+description).tags.length) mask|=bits.tags
        } else mask|=bits.unverified
      }
      group.set(url,mask)
    },
    totals() {
      return Object.fromEntries([...groups].map(([name,g])=>{
        const counts={total:g.size}
        for(const [key,bit] of Object.entries(bits))
          counts[key]=[...g.values()].filter(mask=>mask&bit).length
        return [name,counts]
      }))
    }
  }
}
