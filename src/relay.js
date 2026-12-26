import { hpCap } from './world.js'

// One uninterrupted run. Its individual fights never enter the story or the
// separate arena records. Only a complete, unassisted best time is persistent.
export const marathon=[0,2,1,3,5,4,6,7]
export const available=s=>!!s&&marathon.every(id=>s.wins.includes(id))
export const newRun=s=>({
  rounds:[],elapsed:0,hits:0,replies:0,parries:0,ink:3,hp:null,
  assisted:!!s?.gentle,previous:s?.relayBest||0,record:false
})
export function finishRound(g,s){
  const run=g.relay,id=g.boss.id
  if(g.mode!=='result'||marathon[run.rounds.length]!==id)return false
  run.rounds.push({id,time:g.fightTime,hp:g.p.hp,hits:g.stats.hits})
  run.elapsed+=g.fightTime
  for(const key of ['hits','replies','parries'])run[key]+=g.stats[key]
  run.assisted||=g.assisted
  if(run.rounds.length!==marathon.length||run.assisted)return false
  const time=Number(run.elapsed.toFixed(2))
  run.record=!s.relayBest||time<s.relayBest
  if(run.record)s.relayBest=time
  return run.record
}
export function supply(g,index){
  const run=g.relay
  run.hp=Math.min(hpCap(g.save),g.p.hp+(index===0?3:0))
  run.ink=index===1?9:g.p.ink
}
