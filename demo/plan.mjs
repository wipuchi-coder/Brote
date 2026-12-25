import {Library} from '../lib/store.js'
import {defaults} from '../public/rules.js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const lessons=[
  ['Una lista en Python','Una lista guarda elementos en orden. La primera posición es 0. Si flores = [“rosa”, “lirio”, “tulipán”], ¿qué devuelve flores[1]?','Devuelve “lirio”. Al contar desde cero, el índice 1 corresponde al segundo elemento.'],
  ['Un falso amigo en inglés','Lee “I actually like rainy days”. ¿Cómo traducirías actually en esta frase? Prueba a decirla en voz alta antes de mirar la respuesta.','“En realidad me gustan los días lluviosos”. Para expresar “actualmente” puedes usar currently.'],
  ['Composición en fotografía','Imagina una cuadrícula de tres filas y tres columnas sobre una foto. Si quieres destacar un cielo lleno de nubes, ¿dónde colocarías el horizonte?','Prueba a situarlo sobre la línea inferior. Así el cielo ocupa dos tercios de la imagen. Compara el resultado con el horizonte en el centro.'],
  ['Memoria y estudio activo','Acabas de leer una página. ¿Cómo comprobarías en un minuto qué ideas puedes explicar sin mirar?','Cierra el texto, escribe tres ideas de memoria y contrástalas con la página. Vuelve a intentar explicar lo que faltó.'],
  ['Astronomía desde la ventana','¿Por qué vemos distintas fases de la Luna si el Sol sigue iluminándola? Intenta explicarlo con una lámpara y una pelota.','Al orbitar la Tierra cambia la parte iluminada que vemos. La sombra terrestre sobre la Luna corresponde a un eclipse lunar.'],
  ['Proporciones en una receta','Una masa lleva 300 g de harina y 180 g de agua. Si usas 500 g de harina, ¿cuánta agua mantiene la misma proporción?','300 g de agua. Divide 180 entre 300 y multiplica el resultado por 500.']
]
let date=new Date(2026,0,1,12)
const lib=new Library(':memory:',()=>date)
try {
  // La biblioteca nueva está vacía. Solo la demo precarga temas de ejemplo.
  for(const [name,keywords] of Object.entries(defaults)) lib.catalog({name,keywords})
  lib.import(lessons.map(([title],i)=>({title,url:'https://www.instagram.com/reel/Demo'+i+'/',saved:i+1})))
  const rows=[]
  for(let day=0;day<2;day++) {
    const {tasks,reels}=lib.state()
    assert.equal(tasks.length,3)
    for(const id of tasks) {
      const {title,category}=reels.find(r=>r.id===id)
      assert.notEqual(category,'Por clasificar')
      rows.push([category,...lessons.find(l=>l[0]===title)].join('\t'))
    }
    date=new Date(2026,0,2,12)
  }
  assert.equal(new Set(rows).size,6)
  writeFileSync(process.argv[2],rows.join('\n'))
} finally { lib.db.close() }
