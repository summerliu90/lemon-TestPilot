import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {routesBySkill} from '../harness-routes.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const [profile='web',action='install']=process.argv.slice(2)
assert(['web','headless-third-party'].includes(profile) && ['install','check','remove'].includes(action),'用法 node scripts/install.mjs web|headless-third-party install|check|remove')
const web=profile==='web'
const home=path.resolve(process.env.DSH_HOME || (!web && fs.existsSync(path.join(root,'.dsh-course/profiles/headless-third-party'))?path.join(root,'.dsh-course'):path.join(os.homedir(),'.dsh')))
const folder=path.join(home,'profiles',profile)
console.log('目标目录',folder)
const cli=process.env.DSH_BIN || (web?'dsh':'npm')
function run(...args){
 const prefix=!web&&!process.env.DSH_BIN?['exec','--yes','--package=@deepseek-ai/dsh@0.2.2-rc.5','--','dsh']:[]
 const result=spawnSync(cli,[...prefix,...args],{cwd:root,encoding:'utf8',env:{...process.env,DSH_HOME:home},stdio:['ignore','pipe','inherit'],maxBuffer:16777216})
 if(result.error) throw Error('无法执行 '+cli+'，请检查 PATH 或设置 DSH_BIN 为 dsh 的绝对路径')
 if(result.status!==0) throw Error('Harness 操作失败，请检查上方错误及目标配置')
 return result.stdout.trim()
}
const version=run('--version')
console.log('Harness',version)
assert((web?['0.2.2-rc.5','0.3.0-rc.2']:['0.2.2-rc.5']).includes(version),'该版本尚未验证，请使用说明中的版本')
const dump=()=>run(...(web?['web']:['--profile',profile]),'--dump-config')
const manifest=path.join(folder,'package.json')
if(!fs.existsSync(manifest)&&web&&action==='install') dump()
assert(fs.existsSync(manifest),'请先完成 Harness 配置，课程版需完成 7.2')
const config=JSON.parse(fs.readFileSync(manifest))
const names=[...routesBySkill.keys()].map(s=>s+'-harness')
const installed=[],missing=[]
for(const n of names){
 const dst=path.join(folder,'node_modules',n)
 if(config.dependencies?.[n] || fs.existsSync(dst)){
  assert(fs.existsSync(dst)&&fs.realpathSync(dst)===fs.realpathSync(path.join(root,'plugins',n)),n+' 已关联其他目录或链接失效，请先检查旧安装')
  if(config.dependencies?.[n]) installed.push(n)
  else missing.push(n)
 }else missing.push(n)
}
const plugin=(...args)=>run('plugin','--profile',profile,...args)
if(action==='remove'){
 if(installed.length) plugin('remove',...installed)
 assert(names.every(n=>!JSON.parse(fs.readFileSync(manifest)).dependencies?.[n]))
 console.log('已解除本目录插件注册')
 process.exit(0)
}
assert(!config.dependencies?.['@local/lemon-bug-analyser'] && !config.dsh?.profile?.bundles?.includes('@local/lemon-bug-analyser'),'发现旧版同名插件，已停止。请按 README 备份后迁移')
if(action==='install'&&missing.length) plugin('add',...missing.map(n=>'./plugins/'+n))
const output=dump().split(/\r?\n/).map(l=>l.trim().replace(/^[-] /,''))
for(const [skill,route] of routesBySkill){
 const n=skill+'-harness'
 assert(output.filter(l=>l==='id: '+skill).length===1 && output.includes('name: '+n),'注册异常 '+skill)
 const mod=await import(pathToFileURL(path.join(folder,'node_modules',n,'lib/index.js')))
 let provider
 mod.apply({skills:{registerProvider:create=>{provider=create()}}})
 const [entry]=await provider.list()
 assert(entry.name===skill && entry.invocation.userInvocable && entry.invocation.modelInvocable)
 const body=(await provider.get(entry)).content
 assert(body.trim() && body===fs.readFileSync(path.join(root,'plugins',n,'skills',skill+'.md'),'utf8'))
 console.log('OK',skill,route,body.length+' 字符')
}
console.log('四个技能注册与正文读取检查通过。模型回答需另行验证。')
