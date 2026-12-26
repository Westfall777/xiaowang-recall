import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {TITLE} from '../src/core.js'
const content=await readFile(new URL('../release/'+TITLE+'.html',import.meta.url))
const port=Number(process.env.PORT||4337)
createServer((req,res)=>{
  if(req.url!=='/'){res.writeHead(404);res.end();return}
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'})
  res.end(content)
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
