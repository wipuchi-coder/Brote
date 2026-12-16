import {randomUUID} from 'node:crypto'
import {Connector} from './whatsapp.js'
import {temporaryAuth} from './temporary-auth.js'
import {simulationProbe} from './simulation-probe.js'
import {check} from './store.js'
import {validationStore} from './validation.js'

function connect(probe) {
  return new Connector({get:()=>1,set:()=>{}},'.',{auth:temporaryAuth(),probe})
}

export function validationCenter(rows,file,createConnector=connect) {
  const store=validationStore(rows,file)
  const urls=rows.map(r=>r.url)
  const demo=file===':memory:'
  let active,draft,notice='',closing
  if(demo) {
    const probe=simulationProbe(urls,{validation:true})
    for(const {url,title} of rows) {
      probe.observe({extendedTextMessage:{matchedText:url,title}},[{url}])
    }
    store.save(probe.suggestions())
  }

  function stop(message='') {
    notice=message
    draft=undefined
    if(!active) return closing
    const {wa,timer,timeout}=active
    active=undefined
    clearInterval(timer)
    clearTimeout(timeout)
    wa.finishHistory()
    closing=(async()=>{
      try {
        if(wa.socket?.user) {
          await Promise.race([wa.socket.logout(),new Promise(resolve=>setTimeout(resolve,5000).unref())])
        }
      } catch {} finally {wa.stop()}
    })()
    return closing
  }
  async function start() {
    check(!demo && !active && !draft && !store.current().length,'Ya hay una búsqueda o un lote.')
    const probe=simulationProbe(urls,{validation:true})
    const wa=createConnector(probe)
    const run=active={wa}
    notice=''
    run.timeout=setTimeout(()=>stop('Se agotó el tiempo. No se guardó el lote.'),600000)
    run.timer=setInterval(()=>{
      if(active!==run) return
      if(wa.status==='Conectado' && !run.started) {
        run.started=true
        wa.searchAll()
      }
      if(run.started && !wa.searching) {
        const items=wa.historyComplete?probe.suggestions():[]
        const levels=probe.totals().levels
        stop(wa.historyComplete?'Búsqueda terminada.':'La búsqueda se interrumpió. No se guardó el lote.')
        if(items.length) draft={key:randomUUID(),items,levels}
        else if(wa.historyComplete) notice='No se encontraron sugerencias verificables.'
      } else if(!wa.socket && !['Conectando','Reconectando'].includes(wa.status)) {
        stop('No se pudo conectar. Comprueba el dispositivo antes de reintentar.')
      }
    },400)
    await wa.start()
  }
  async function handle(path,data) {
    switch(path) {
      case '/capture':
        check(data.confirmed===true)
        await start()
        break
      case '/cancel':
        await stop('Búsqueda cancelada. No se guardó el lote.')
        break
      case '/save':
        check(draft && draft.key===data.key && data.confirmed===true,'Revisa el lote antes de guardarlo.')
        store.save(draft.items)
        draft=undefined
        notice=''
        break
      case '/decision':
        store.decide(data)
        break
      case '/validation': break
      default: throw new RangeError('Operación no disponible en el centro de validación.')
    }
    const run=active
    if(run) {
      const info=await run.wa.pairing()
      if(run===active) return {capture:true,status:info.historyStatus||info.status,image:info.image}
    }
    if(draft) {
      const {levels,key,items}=draft
      return {draft:true,key,levels,count:items.length,total:urls.length}
    }
    return {items:store.current(),topics:store.topics,total:urls.length,demo,notice}
  }
  return {handle,lock:()=>stop(),close:async()=>{await stop();store.close()}}
}
