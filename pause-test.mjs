import WS from "ws"
import fs from "node:fs"
import assert from 'node:assert/strict'
const pcm=Buffer.concat([fs.readFileSync('/tmp/prefix.raw'),Buffer.alloc(23040),fs.readFileSync('/tmp/suffix.raw'),Buffer.alloc(96000)])
const socket=new WS('ws://127.0.0.1:3000/voice',{origin:'http://127.0.0.1:3000'})
let i=0,turns=[]
socket.on('open',()=>socket.send(JSON.stringify({lang:'en-IN'})))
socket.on('message',data=>{
 const msg=JSON.parse(data)
 if(msg.event==='session.begin'){
 const t=setInterval(()=>{if(i<pcm.length)socket.send(pcm.subarray(i,i+=1600));else{clearInterval(t);socket.close()}},50)
 }
 if(msg.event==='transcript.final')turns.push(msg.text)
 if(['transcript.final','waiting','vad.speech_start','vad.speech_end'].includes(msg.event))console.log(msg.event,msg.text)
})
socket.on('close',()=>{assert.equal(turns.length,1);assert.match(turns[0],/between.*moon/i)})
