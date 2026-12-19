import {products as catalogue} from './pricing.js'

const fields = {size:'Size', measurement:'Measurement', engraving:'Engraving', script:'Lettering', manual:'Custom grade', purity:'Gold purity', stone:'Stone colour', shape:'Stone shape', grade:'Diamond grade'}
const storageKey = 'my-carat:private-options:v1'
let saved = []
try {
  const entries = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
  if (Array.isArray(entries)) saved = entries.filter(entry => entry && typeof entry.id === 'string').slice(-150)
} catch {}

export function normalisePreferences(value) {
  const cleaned = {}
  for (const key of Object.keys(fields)) {
    const text = typeof value?.[key] === 'string' ? value[key].trim().slice(0, key === 'engraving' ? 20 : 80) : ''
    if (text) cleaned[key] = text
  }
  if (!cleaned.engraving) delete cleaned.script
  return cleaned
}

export function preferenceSummary(value) {
  return Object.entries(normalisePreferences(value)).map(([key,text]) => fields[key] + ' · ' + text).join(' / ')
}

export function rememberPreferences(value) {
  const prefs = normalisePreferences(value)
  if (!Object.keys(prefs).length) return ''
  const json = JSON.stringify(prefs)
  const previous = saved.find(entry => JSON.stringify(entry.prefs) === json)
  if (previous) return previous.id
  const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => byte.toString(16).padStart(2,'0')).join('')
  saved.push({id,prefs})
  saved = saved.slice(-150)
  try { sessionStorage.setItem(storageKey, JSON.stringify(saved)) } catch {}
  return id
}

export function recallPreferences(id) {
  return normalisePreferences(saved.find(entry => entry.id === id)?.prefs)
}

const legacyShortlist = 'my-carat:shortlist:v1'
const shortlistPrefix = 'my-carat:shortlist:piece:'
const inMemory = new Map()

function readSavedValue(key) {
  try {
    const value = localStorage.getItem(key)
    return value === null ? undefined : JSON.parse(value)
  } catch {
    return undefined
  }
}

export function savedPieces(onlyPiece) {
  const previous = readSavedValue(legacyShortlist)
  const legacy = Array.isArray(previous) ? previous : []
  return (onlyPiece ? [onlyPiece] : catalogue).flatMap((piece) => {
    const saved = inMemory.has(piece.id) ? inMemory.get(piece.id) : readSavedValue(shortlistPrefix + piece.id)
    const legacyIndex = legacy.findIndex((entry) => entry?.id === piece.id)
    const entry = saved === undefined ? legacy[legacyIndex] : saved
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
    const metal = piece.finishes.find(({id}) => id === entry.metal) ?? piece.finishes[0]
    const origin = piece.material !== 'gold' && ['natural', 'lab'].includes(entry.origin) ? entry.origin : ''
    return [{id: piece.id, metal: metal.id, origin, preferences: normalisePreferences(entry.preferences), time: Number.isFinite(entry.time) ? entry.time : -legacyIndex}]
  }).sort((a, b) => b.time - a.time)
}

export function storePiece(id, entry) {
  try {
    // Each piece has its own key so tabs can save different pieces independently.
    // A null entry also suppresses a piece from the earlier array format.
    localStorage.setItem(shortlistPrefix + id, JSON.stringify(entry))
    inMemory.delete(id)
  } catch {
    inMemory.set(id, entry)
  }
}

export function watchShortlist(refresh) {
  const onStorage = ({key}) => {
    if (key === null || key === legacyShortlist || key.startsWith(shortlistPrefix)) refresh()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

// Keep a short, tab-local history. Never put sizes, engravings or contact data here.
const recentKey = 'my-carat:recent:v1'
let recent = []
try {
  const items = JSON.parse(sessionStorage.getItem(recentKey) || '[]')
  if (Array.isArray(items)) recent = items.slice(0, 4)
} catch {}

export function recentPieces() {
  return recent.flatMap(item => {
    const product = catalogue.find(piece => piece.id === item?.id)
    const finish = product?.finishes.find(choice => choice.id === item.metal)
    return finish ? [{product, finish}] : []
  })
}

export function rememberPiece(id, metal) {
  if (recent[0]?.id === id && recent[0]?.metal === metal) return
  recent = [{id, metal}, ...recent.filter(item => item?.id !== id)].slice(0, 4)
  try { sessionStorage.setItem(recentKey, JSON.stringify(recent)) } catch {}
}

export function clearRecentPieces() {
  recent = []
  try { sessionStorage.removeItem(recentKey) } catch {}
}


const quoteKey = 'my-carat:estimates:v1'
let localQuotes
export function readEstimates() {
  let values=localQuotes
  try {values ??= JSON.parse(localStorage.getItem(quoteKey) || '[]')} catch {}
  return (Array.isArray(values)?values:[]).slice(0,30).flatMap(item=>{
    const piece=catalogue.find(p=>p.id===item?.id)
    if(!piece || !Number.isSafeInteger(item.time) || !Number.isFinite(item.total) || !piece.finishes.some(f=>f.id===item.metal))return []
    return [{id:piece.id, time:item.time, metal:item.metal, origin:piece.material==='gold'?'':item.origin==='natural'?'natural':'lab', preferences:normalisePreferences(item.preferences), total:item.total}]
  })
}
function writeEstimates(values) {
  try { localStorage.setItem(quoteKey,JSON.stringify(values));localQuotes=undefined;return true }
  catch { localQuotes=values;return false }
}
export const removeEstimate = time => writeEstimates(readEstimates().filter(q=>q.time!==time))
export function keepEstimate(product,selection,total) {
  const entry={id:product.id,metal:selection.metal,origin:product.material==='gold'?'':selection.origin||'lab',preferences:normalisePreferences(selection.preferences)}
  const different=q=>entry.id!==q.id || entry.metal!==q.metal || entry.origin!==q.origin || JSON.stringify(entry.preferences)!==JSON.stringify(q.preferences)
  const existing=readEstimates()
  // A saved quote's timestamp also identifies its View, Add and Remove controls.
  const matched=existing.find(q=>!different(q))
  if(matched) {
    matched.total=total
    return writeEstimates(existing)
  }
  let time=Date.now()
  while(existing.some(q=>q.time===time))time++
  return writeEstimates([{...entry,total,time},...existing].slice(0,30))
}

export const profileKey='my-carat:shopping-profile:v1'
export function profile(){
  try{
    const p=JSON.parse(sessionStorage.getItem(profileKey)||'{}')
    return typeof p?.name==='string'?{name:p.name.trim().slice(0,45),metal:['white','yellow','rose'].includes(p.metal)?p.metal:'',origin:['natural','lab'].includes(p.origin)?p.origin:'',size:/^([1-9]|[12][0-9]|30)$/.test(p.size)?String(p.size):''}:{}
  }catch{return {}}
}
