import {randomBytes,randomInt,timingSafeEqual} from 'node:crypto'

const minute=60000
function equal(a,b) {
  if(!a || typeof b!=='string' || a.length!==b.length) return false
  const bytes=Buffer.from(b)
  return bytes.length===a.length && timingSafeEqual(Buffer.from(a),bytes)
}

// Una consola, un desafío y una sesión por proceso. Nunca se escriben en la biblioteca.
export function panelAccess(onLock,now=Date.now) {
  let code,until=0,attempts=0,blocked=0,session,idle=0,end=0
  function lock() {
    code=undefined
    const active=!!session
    session=undefined
    if(active) onLock()
  }
  function expire() {
    const time=now()
    if(session && time>=Math.min(idle,end)) lock()
    if(time>=until) code=undefined
  }
  function issue(automatic=false) {
    expire()
    if(now()<blocked) return
    code=automatic===true?randomBytes(32).toString('base64url'):String(randomInt(100000000)).padStart(8,'0')
    attempts=0
    until=now()+2*minute
    return code
  }
  function login(candidate) {
    expire()
    if(now()<blocked) return {status:429}
    if(!equal(code,candidate)) {
      if(code && ++attempts>=5) {
        code=undefined
        blocked=now()+30000
        return {status:429}
      }
      return {status:401}
    }
    lock()
    session=randomBytes(32).toString('base64url')
    end=now()+8*60*minute
    return {status:200,token:session,...touch()}
  }
  function touch() {
    idle=Math.min(now()+20*minute,end)
    return {remaining:idle-now()}
  }
  function valid(header) {
    expire()
    return !!session && equal('Bearer '+session,header)
  }
  return {issue,login,valid,lock,expire,touch}
}
