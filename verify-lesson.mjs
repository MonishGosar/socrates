import {opening} from './openings.mjs'
import {teach} from './teach.mjs'
for(const user of ["Teach me about gravity from scratch.", "Why does a ball fall faster on Earth than on the Moon?"]){
 const p={user,board:'',history:[],lang:'en-IN'}
 if(opening(user,p.lang,'',[]))throw Error("unexpected prepared lesson")
 const cues=[]
 const answer=await teach(p,process.env.SARVAM_API_KEY,new AbortController().signal,e=>{if(e.error)console.log(e.error)},c=>{if(typeof c==='string')cues.push(JSON.parse(c).text)})
 console.log(user,cues,answer?.state)
}
