import {createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {existsSync} from 'node:fs'
import {dictionary} from './topics.js'
import {pending} from '../public/rules.js'

export function applyTopics(db,file) {
  if(!existsSync(file)) return 0
  const source=new DatabaseSync(file,{readOnly:true})
  let items
  try {
    items=source.prepare('SELECT ref,topic,level,decision,correction FROM recommendations').all()
  } finally {source.close()}
  const byRef=new Map(items.map(r=>[r.ref,r]))
  db.exec('BEGIN IMMEDIATE')
  try {
    const update=db.prepare('UPDATE reels SET category=?,manual=? WHERE id=? AND manual=0 AND category=?')
    let changed=0
    for(const {id,url} of db.prepare('SELECT id,url FROM reels WHERE manual=0 AND category=?').all(pending)) {
      const item=byRef.get(createHash('sha256').update(url).digest('hex'))
      if(!item || !['alta','media'].includes(item.level) ||
        !['pendiente','aceptada','corregida'].includes(item.decision)) continue
      const corrected=item.decision==='corregida'
      const category=corrected?item.correction:item.topic
      if(Object.hasOwn(dictionary,category) && db.prepare("SELECT 1 FROM categories WHERE name=?").get(category)) changed+=update.run(category,Number(corrected),id,pending).changes
    }
    db.exec('COMMIT')
    return changed
  } catch(e) {db.exec('ROLLBACK');throw e}
}
