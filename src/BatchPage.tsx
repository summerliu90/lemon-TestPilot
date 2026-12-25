import {inspect} from './sample'
import * as X from 'xlsx'
import {useState} from 'react'
import {request,result,generate,csv,hints,Field,Sample} from './batch'
import './batch.css'
const example='账号从 qa00001 开始递增且唯一，邮箱为账号加 @example.com，状态轮换 active 和 disabled'
export function BatchPage(){
 const [rules,setRules]=useState(''),[count,setCount]=useState(100),[sample,setSample]=useState<Sample[]>([]),[file,setFile]=useState('')
 const [fields,setFields]=useState<Field[]>([]),[rows,show]=useState<Record<string,string>[]>([]),[busy,wait]=useState(false),[error,warn]=useState(''),[id,record]=useState('')
 function clear(){setFields([]);show([]);warn('');record('')}
 async function load(f:File){
  clear();wait(true);setSample([]);setFile('')
  try{
   if(f.size>5*1024*1024||!/[.](xlsx|xls|csv)$/i.test(f.name))throw Error('请选择 5 MB 以内的 Excel 或 CSV')
   const sampleFile=inspect(await f.arrayBuffer());setSample(sampleFile.summary);setFile(f.name+' · '+sampleFile.length+' 行样本')
  }catch(e:any){warn(e.message)}finally{wait(false)}
 }
 async function parse(){
  clear();wait(true)
  try{
   const res=await fetch('/api/workbench/runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request(rules,count,sample))})
   const run=await res.json()
   if(!res.ok)throw Error(run.error||'请求失败')
   record(run.id);const f=result(run,sample,rules)
   if(f.some(x=>!x||typeof x.name!=='string'||typeof x.rule!=='string'||typeof x.unique!=='boolean'||!Object.hasOwn(hints,x.type)))throw Error('返回的字段格式不正确，请补充规则后重试')
   setFields(f)
  }catch(e:any){warn(e.message)}finally{wait(false)}
 }
 function edit(i:number,v:Partial<Field>){show([]);warn('');setFields(fields.map((f,j)=>i===j?{...f,...v}:f))}
 let preview:Record<string,string>[]=[],issue=''
 if(fields.length)try{preview=generate(fields,Math.min(count,3))}catch(e:any){issue=e.message}
 async function save(excel:boolean){
  const data=[fields.map(f=>f.name),...rows.map(r=>fields.map(f=>r[f.name]))]
  if(excel){const book=X.utils.book_new();X.utils.book_append_sheet(book,X.utils.aoa_to_sheet(data),'测试数据');X.writeFile(book,'测试数据-'+count+'.xlsx');return}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv(data)],{type:'text/csv;charset=utf-8'}));a.download='测试数据-'+count+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 const data=rows.length>5?[...rows.slice(0,4),rows.at(-1)!]:rows.length?rows:preview
 return <div className="page stack wb-page batch74">
 <div className="page-intro"><div><span className="wb-kicker">lemon-test-data-engine</span><h2>批量生成测试数据</h2><p>描述字段规则，或提供一份表格样本。核对样例后，导出完整数据。</p></div></div>
 <section className="panel"><fieldset disabled={busy}>
 <div className="batchHead"><h3>01　定义数据</h3><button className="button subtle" onClick={()=>{clear();setRules(example)}}>填入账号示例</button></div>
 <div className="batchGrid"><label>生成规则{file?'（可选，优先于样本推断）':''}<textarea value={rules} rows={6} maxLength={3000} onChange={e=>{clear();setRules(e.target.value)}} placeholder={'例如：'+example+'。'}/></label>
 <label className="upload74" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&e.dataTransfer.files[0])load(e.dataTransfer.files[0])}}><strong>{file||'点击或拖入表格样本'}</strong><span>Excel / CSV · 最大 5 MB</span><small>首个工作表，首行为表头，读取前 50 行数据</small><input type="file" accept=".xlsx,.xls,.csv" onChange={e=>{const f=e.target.files?.[0];if(f)load(f);e.target.value=''}}/></label></div>
 {file&&<><div className="batchHead"><strong>将提交的字段摘要</strong><button className="button subtle" onClick={()=>{clear();setSample([]);setFile('')}}>移除样本</button></div><div className="chips74">{sample.map(x=><span key={x.name}>{x.name} · {x.format} · {x.distinct} 种值</span>)}</div></>}
 <p>仅提交规则、数量和字段摘要给已配置的模型，执行记录会保存这些内容。样本原始行留在本机。仅上传样本时，编号类字段默认使用合成序号。需要固定选项时请写明，勿填写真实个人信息。</p>
 <div className="batchHead"><label>生成数量　<input type="number" min="1" max="10000" value={count||''} onChange={e=>{clear();setCount(+e.target.value)}}/>　条（1–10,000）</label><button disabled={busy||(!rules.trim()&&!file)||!Number.isInteger(count)||count<1||count>10000} className="button primary" onClick={parse}>{busy?'正在解析…':'解析规则并预览'}</button></div>
 </fieldset></section>
 {fields.length>0&&<section className="panel"><h3>02　核对字段规则</h3><p>可以直接修改规则。数值和日期按最小单位递增，达到上限后循环。唯一列出现重复时停止生成。</p>
 {fields.map((f,i)=><div key={i} className="field74"><strong>{f.name}</strong><select aria-label={f.name+' 类型'} value={f.type} onChange={e=>edit(i,{type:e.target.value as Field['type'],rule:''})}>{Object.keys(hints).map((t,j)=><option key={t} value={t}>{['流水号','拼接或常量','枚举','数值','日期'][j]}</option>)}</select><label><input aria-label={f.name+' 规则'} value={f.rule} onChange={e=>edit(i,{rule:e.target.value})}/><small>{hints[f.type]}</small></label><label><input type="checkbox" checked={f.unique} onChange={e=>edit(i,{unique:e.target.checked})}/> 唯一</label></div>)}
 <div className="batchHead"><h3>{rows.length?'已生成 '+rows.length+' 条 · 唯一性检查通过':'样例预览 · 前 '+preview.length+' 条'}</h3>{rows.length?<div><button className="button subtle" onClick={()=>save(false)}>导出 CSV</button> <button className="button primary" onClick={()=>save(true)}>导出 Excel</button></div>:<button className="button primary" disabled={!!issue} onClick={()=>{try{show(generate(fields,count));warn('')}catch(e:any){warn(e.message)}}}>确认生成 {count} 条</button>}</div>
 <div style={{overflowX:'auto'}}><table><thead><tr><th>序号</th>{fields.map((f,i)=><th key={i}>{f.name}</th>)}</tr></thead><tbody>{data.map((r,i)=><tr key={i}><td>{rows.length>5&&i===4?count:i+1}</td>{fields.map(f=><td key={f.name}>{r[f.name]}</td>)}</tr>)}</tbody></table></div>
 <p>全量数据仅在当前页面保留，请在离开前导出。编号和日期建议使用 Excel 保留格式。</p></section>}
 {(error||issue)&&<section className="panel" role="alert">{error||issue}</section>}{id&&<small>执行记录 · {id}</small>}</div>
}
