export type Field={name:string,type:'sequence'|'template'|'choices'|'number'|'date',rule:string,unique:boolean}
export type Sample={name:string,format:string,distinct:number}
export const skill='lemon-test-data-engine'
export function describe(rows:string[][]):Sample[]{
 const [header,...body]=rows
 if(!header?.length||!body.length||header.length>40||new Set(header).size!==header.length||header.some(x=>!x?.trim()||x.length>60))throw Error('需要 1–40 个不重复的非空表头和至少一行数据')
 return header.map((name,i)=>{
  const vals=body.map(row=>String(row[i]??'').trim()).filter(Boolean)
  const formats=vals.map(x=>/^[^@\s]+@[^@\s]+$/.test(x)?'邮箱':/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(x)?'日期':/^-?\d+\.\d+$/.test(x)?'小数，精度'+x.split('.')[1].length:/^\d+$/.test(x)?(x.startsWith('0')?'前导零，':'')+x.length+'位数字':(x.slice(0,80).match(/[A-Za-z]+|[0-9]+|[^A-Za-z0-9]+/gu)||[]).map(t=>(/^[A-Za-z]/.test(t)?'字母':/^\d/.test(t)?'数字':'其他字符')+'×'+t.length).join('+'))
  return {name,format:[...new Set(formats)].slice(0,3).join(' / ')||'空值',distinct:new Set(vals).size}
 })
}
export function request(rules:string,count:number,sample:Sample[]){
 if(!Number.isInteger(count)||count<1||count>10000||(!rules.trim()&&!sample.length))throw Error('请输入规则或上传样本，数量为 1–10000 的整数')
 const text='数据规则：只用本次输入，不调用工具或读取文件，样本摘要已经完整。编号、ID、账号、邮箱默认为唯一流水号，关联列使用 template。按 schema_plan 协议设计合成数据字段，数量以 count 为准。仅返回 JSON，顶层 fields 数组、validation.result、human_review_required。每项含 name,type,rule,unique。type 仅允许 sequence、template、choices、number、date，邮箱递增用 sequence 如 1|5|mail|@example.com，unique 为布尔值。sequence 规则为 起始整数|补零宽度|前缀|后缀，template 用 {前列名} 引用前列或写常量，choices 用 | 分隔轮换，number 为 最小值|最大值|小数位，date 为 起始日期|截止日期。样本表头原序保留。无法准确表达时返回 FAIL 和 message。'+JSON.stringify({rules,count,sample})
 return {skill,title:'批量测试数据 · '+count+' 条',text,input:{mode:'schema_plan',rules,count,sample}}
}
export function result(run:any,sample:Sample[],rules:string):Field[]{
 const r=run.result?.sections?.test_data
 if(run.result?.harness?.skill!==skill||!run.result.harness.harness_session_id||r?.validation?.result!=='PASS'||r.human_review_required!==true||!Array.isArray(r.fields))throw Error(String(r?.message||'规则未确认，请补充字段及取值要求后重试'))
 if(sample.length&&JSON.stringify(sample.map(x=>x.name))!==JSON.stringify(r.fields.map((x:Field)=>x.name)))throw Error('返回字段与样本表头不一致，请重新解析')
 return r.fields.map((x:any,i:number)=>{
  const sampleField=sample[i]
  if(sampleField&&!rules.trim()&&/编号$|^id$|^账号$|^邮箱$/i.test(sampleField.name)&&x?.type==='choices'&&x.unique===false){
    const width=sampleField.format.match(/数字×(\d+)|(\d+)位数字/)
    const prefix=/邮箱/.test(x.name)?'mail':/账号/.test(x.name)?'qa':'X'.repeat(Math.min(10,Number(sampleField.format.match(/字母×(\d+)/)?.[1]||0)))
    return {...x,type:'sequence',rule:'1|'+Math.min(30,Number(width?.[1]||width?.[2]||5))+'|'+prefix+'|'+(/邮箱/.test(x.name)?'@example.com':''),unique:true}
  }
  return x?.type==='email'&&/^\d+\|\d+\|[^|]*\|@[^|]+$/.test(x.rule)?{...x,type:'sequence'}:x})
}
export const hints={sequence:'起始整数|补零宽度|前缀|后缀',template:'常量或 {前列名}@example.com',choices:'选项一|选项二（轮换）',number:'最小值|最大值|小数位',date:'YYYY-MM-DD|YYYY-MM-DD'}
export function generate(fields:Field[],count:number){
 if(!fields.length||fields.length>40||!Number.isInteger(count)||count<1||count>10000)throw Error('字段或条数超出范围')
 const names=new Set<string>(),seen=fields.map(()=>new Set<string>())
 const builders=fields.map(({name,type,rule})=>{
  const fail=():never=>{throw Error('请检查字段 '+name+' 的规则：'+(hints[type]||'不支持该类型'))}
  if(typeof name!=='string'||!name.trim()||name.length>60||names.has(name)||typeof rule!=='string'||!rule.length||rule.length>512)fail()
  const [a,b,c='',d='',extra]=rule.split('|'),x=Number(a),y=Number(b),z=Number(c)
  let fn:(i:number,row:Record<string,string>)=>string
  if(type==='sequence'){
   if(!/^\d+$/.test(a)||!Number.isSafeInteger(x+count)||!Number.isInteger(y)||y<0||y>30||extra!==undefined)fail()
   fn=i=>c+String(x+i).padStart(y,'0')+d
  }else if(type==='template'){
   if(/[{}]/.test(rule.replace(/\{([^{}]+)\}/g,(_,k)=>names.has(k)?'':fail())))fail()
   fn=(_,row)=>rule.replace(/\{([^{}]+)\}/g,(_,k)=>row[k])
  }else if(type==='choices'){
   const options=rule.split('|');if(options.some(s=>!s.trim()))fail()
   fn=i=>options[i%options.length]
  }else if(type==='number'||type==='date'){
   const date=type==='date',scale=date?1:10**z
   const day=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)?Date.parse(s)/86400000:fail()
   if(date?rule.split('|').length!==2:(!a||!b||!Number.isInteger(z)||z<0||z>6||rule.split('|').length>3))fail()
   const lo=date?day(a):Math.round(x*scale),hi=date?day(b):Math.round(y*scale)
   if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||hi<lo||(!date&&(lo/scale!==x||hi/scale!==y)))fail()
   fn=i=>{const n=lo+i%(hi-lo+1);return date?new Date(n*86400000).toISOString().slice(0,10):(n/scale).toFixed(z)}
  }else return fail()
  names.add(name);return fn
 })
 let size=0
 return Array.from({length:count},(_,i)=>{
  const row:Record<string,string>=Object.create(null)
  fields.forEach(({name,unique},k)=>{
   const value=builders[k](i,row)
   if(value.length>1024||(size+=value.length)>12000000)throw Error('数据过大，请缩小批次或简化模板')
   if(unique&&seen[k].has(value))throw Error(name+' 在第 '+(i+1)+' 行出现重复，请扩大取值范围')
   if(unique)seen[k].add(value)
   row[name]=value
  });return row
 })
}
export function csv(rows:string[][]){
 return '\uFEFF'+rows.map(r=>r.map(v=>'"'+(/^[\s]*[=+@-]/.test(v)&&!/^[-+]?[0-9]+(\.\d+)?$/.test(v)?"'":'')+v.replaceAll('"','""')+'"').join(',')).join('\r\n')
}
