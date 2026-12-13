import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import {createReadStream,statSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

// Keep the development TOWN on the same origin so it shares the coin wallet.
const repository=path.resolve(fileURLToPath(new URL('../../',import.meta.url)))
const townDevelopment={
  name:'town-development',
  configureServer(server:import('vite').ViteDevServer){
    server.middlewares.use((req,res,next)=>{
      const pathname=decodeURIComponent(new URL(req.url??'/', 'http://localhost').pathname)
      if(!pathname.startsWith('/27_town/src/')&&!pathname.startsWith('/docs/'))return next()
      let target=path.resolve(repository,'.'+pathname)
      if(!target.startsWith(repository+path.sep))return next()
      try{
        if(statSync(target).isDirectory())target=path.join(target,'index.html')
        const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.wav':'audio/wav','.mp3':'audio/mpeg','.ogg':'audio/ogg','.webmanifest':'application/manifest+json'}
        res.setHeader('Content-Type',mime[path.extname(target)]??'application/octet-stream')
        createReadStream(target).on('error',()=>res.destroy()).pipe(res)
      }catch{next()}
    })
  }
}

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const base = command === 'build' 
    ? './'
    : '/';

  return {
    plugins: [react(),townDevelopment],
    base,
    build: {
      outDir: '../../docs/think-lab-from-buggy-code', // GitHub Pages用
      emptyOutDir: true, // ビルド前にフォルダをクリア
      rollupOptions: {
        input: {
          game: fileURLToPath(new URL('./index.html', import.meta.url)),
          help: fileURLToPath(new URL('./help.html', import.meta.url)),
        },
      },
    },
  };
});
