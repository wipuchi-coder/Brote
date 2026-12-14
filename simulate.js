import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {scoreTopics} from './lib/topics.js'
import {pending} from './public/rules.js'

const db=new DatabaseSync(join(process.env.LOCALAPPDATA || process.cwd(),'BroteLocal','brote.sqlite'),{readOnly:true})
try {
  db.exec('PRAGMA query_only=ON; BEGIN')
  const hasMeta=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='reel_meta'").get()
  const rows=db.prepare('SELECT title,manual,category,'+(hasMeta?'tags FROM reels LEFT JOIN reel_meta USING(code)':'NULL AS tags FROM reels')+' WHERE category=?').all(pending)
  const total=db.prepare('SELECT count(*) n FROM reels').get().n
  const counts={},topics={}
  let multiple=0
  for(const row of rows){
    const {status,suggestion,ranking}=scoreTopics({...row,meta:{tags:JSON.parse(row.tags || '[]')}})
    counts[status]=(counts[status] || 0)+1
    if(ranking.length>1) multiple++
    if(status==='sugerida') topics[suggestion]=(topics[suggestion] || 0)+1
  }
  console.log(JSON.stringify({total,pendientes:rows.length,conVariasCategorias:multiple,counts,topics},null,2))
} finally { db.close() }
