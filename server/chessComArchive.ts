import type {IncomingMessage,ServerResponse} from 'node:http';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import type {Plugin} from 'vite';
import {chessComArchivePath,chessComUsernamePattern} from '../src/chessComArchivePath';

const archivePattern=/^\/([^/]+)\/(archives|\d{4}\/(?:0[1-9]|1[0-2]))$/;

export function chessComArchivePlugin():Plugin{
  const setup=(server:{middlewares:{use:(path:string,fn:(request:IncomingMessage,response:ServerResponse)=>void)=>void};config:{base:string}})=>{
    server.middlewares.use(`${server.config.base}${chessComArchivePath}`,async(request,response)=>{
      const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Chess-Coach-Archive':'1'};
      const respond=(status:number)=>{if(!response.destroyed)response.writeHead(status,headers).end('{}');};
      if(request.method!=='GET')return respond(405);
      if(request.headers['x-chess-coach']!=='1' || request.headers['sec-fetch-site']==='cross-site' ||
         request.headers.origin && !['http','https'].some(protocol=>request.headers.origin===`${protocol}://${request.headers.host}`))return respond(403);
      const match=archivePattern.exec(request.url ?? '');
      if(!match || !chessComUsernamePattern.test(match[1]))return respond(400);
      const [,username,path]=match;
      const controller=new AbortController();
      response.once('close',()=>controller.abort());
      try{
        const upstream=await fetch(`https://api.chess.com/pub/player/${username.toLowerCase()}/games/${path}`,{
          headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(18_000)]),
        });
        if(!upstream.ok || !upstream.body || !upstream.headers.get('content-type')?.includes('application/json')){
          await upstream.body?.cancel();
          return respond(upstream.ok?502:upstream.status);
        }
        response.writeHead(200,headers);
        await pipeline(Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream),response);
      }catch{
        if(response.headersSent)response.destroy();
        else respond(502);
      }
    });
  };
  return {name:'chess-coach-chess-com-archive',configureServer:setup,configurePreviewServer:setup};
}
