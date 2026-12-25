import {describe,request,result,generate} from './src/batch.ts'
for(const [rules,count,sample] of [['账号从 qa00001 开始递增且唯一，邮箱为账号加 @example.com，状态轮换 active 和 disabled',100,[]],['邮箱从 mail00001@example.com 开始递增，不重复',1000,describe([['邮箱'],['x@example.com'],['y@example.com']])],['',12,describe([['员工编号','部门','入职日期'],['E001','销售','2025-03-01'],['E002','开发','2025-03-02']])]]){
 const res=await fetch('http://127.0.0.1:3344/api/workbench/runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request(rules,count,sample))})
 const run=await res.json()
 try{const f=result(run,sample,rules),rows=generate(f,count);console.log(f,rows.length,rows[0],rows.at(-1))}catch(e){console.log(e.message,JSON.stringify(run.result?.sections?.test_data||run.error).slice(0,400));process.exitCode=1}
}
