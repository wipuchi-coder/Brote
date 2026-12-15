import {initAuthCreds} from '@whiskeysockets/baileys'

// Una vinculación por proceso. Los reinicios internos del socket reutilizan el estado.
export function temporaryAuth() {
  let current,key
  return async name=>{
    if(current && key===name) return current
    key=name
    const data=new Map()
    const keys={
      async get(type,ids) {
        const entries=data.get(type)
        return Object.fromEntries(ids.filter(id=>entries?.has(id)).map(id=>[id,entries.get(id)]))
      },
      async set(batch) {
        for(const [type,items] of Object.entries(batch)) {
          if(!data.has(type)) data.set(type,new Map())
          const entries=data.get(type)
          for(const [id,value] of Object.entries(items)) {
            if(value==null) entries.delete(id)
            else entries.set(id,value)
          }
        }
      },
      async clear(){data.clear()},
      async *list(type){yield* data.get(type) || []},
      async *listIds(type){yield* data.get(type)?.keys() || []}
    }
    current={state:{creds:initAuthCreds(),keys},saveCreds:async()=>{}}
    return current
  }
}
