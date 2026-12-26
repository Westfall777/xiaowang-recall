import { restore } from './game.js'

export const STORE='midnight-mail/save-v1', OPTIONS='midnight-mail/preferences-v1', BACKUP='midnight-mail/previous-v1'
const format='xiaowang-recall'
export function load(key){
  if(typeof window==='undefined')return null
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
export function pack(s){
  return JSON.stringify({game:format,version:1,progress:restore(s)},null,2)
}
export function unpack(text){
  if(typeof text!=='string'||text.length>65536)return null
  try{
    const data=JSON.parse(text)
    if(data.game!==format||data.version!==1)return null
    const raw=data.progress, s=restore(raw)
    if(!s||!s.seen.includes(s.at))return null
    for(const key of ['seen','wins','film','read','endings']){
      if(!Array.isArray(raw[key])||s[key].length!==raw[key].length)return null
    }
    for(const key of ['deaths','foes','elapsed']){
      if(typeof raw[key]!=='number'||raw[key]!==s[key]||raw[key]>1e9)return null
    }
    if(s.endings.length&&!s.wins.includes(7))return null
    if(s.wins.includes(7)&&s.wins.length!==8)return null
    if(raw.stamps&&['drums','kite','mirror'].some(id=>raw.stamps[id]!==s.stamps[id]))return null
    return s
  }catch{return null}
}
export function exportSave(s){
  const url=URL.createObjectURL(new Blob([pack(s)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url
  a.download='小王历险记-存档-'+new Date().toISOString().replace(/\D/g,'').slice(0,14)+'.json'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),20000)
}
export function importSave(){
  return new Promise((resolve,reject)=>{
    const input=document.createElement('input')
    input.type='file'
    input.accept='.json,application/json'
    input.hidden=true
    document.body.append(input)
    input.oncancel=()=>{input.remove();resolve(null)}
    input.onchange=async()=>{
      const file=input.files?.[0]
      input.remove()
      if(!file){resolve(null);return}
      try{
        const s=file.size<=65536&&unpack(await file.text())
        if(!s)throw Error('Invalid save')
        resolve(s)
      }catch(e){reject(e)}
    }
    try{input.click()}catch(e){input.remove();reject(e)}
  })
}
