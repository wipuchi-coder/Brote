import {defaults} from '../public/rules.js'
import {dictionary} from '../lib/topics.js'

// Los escenarios anteriores a PR3 presuponen un catálogo ya configurado.
export function sampleCategories(lib){
  for(const name of Object.keys(dictionary)) lib.catalog({name,keywords:defaults[name]||''})
  return lib
}
