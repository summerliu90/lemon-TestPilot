// Writes four test records and uses the configured model.
import {routesBySkill} from '../harness-routes.mjs'
import assert from 'node:assert/strict'
const checks = [
 ['lemon-testcase','需求背景：登录密码长度8到20。验收标准：必须覆盖7、8、20、21。生成4条简短用例。',x=>x.cases?.length>=4 && x.coverage && x.assumptions],
 ['lemon-bug-analyser','问题标题：登录异常。测试环境，复现步骤：点击登录，实际结果500，预期结果进入首页。简要列出已知事实和待验证原因。',x=>Object.keys(x).some(k=>!['need_more_info','risk_level','human_review_required'].includes(k))],
 ['lemon-test-data-engine','数据规则：seed=1，生成1条模拟订单，单价3元数量2，金额=单价乘数量，使用 amount 字段。',x=>x.data?.[0]?.amount==='6.00' && /^(pass(ed)?|成功|通过)$/i.test(x.validation?.result)],
 ['lemon-test-report','版本v1，测试范围登录模块。执行结果：总计10通过9失败1，发布要求通过数除以总数必须达到100%。',x=>x.metrics && x.conclusion==='No-Go']
]
const port=Number(process.env.TESTPILOT_VERIFY_PORT || 3344)
const seen=new Set()
for(const [skill,text,check] of checks){
 const route=routesBySkill.get(skill)
 try {
  const post=async (path,status)=>{
   const res=await fetch('http://127.0.0.1:'+port+'/api/workbench/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'连通性验证 '+route,text,selectedRoutes:[route]}),signal:AbortSignal.timeout(320000)})
   assert.equal(res.status,status,path+' HTTP '+res.status)
   return res.json()
  }
  const pre=await post('preflight',200)
  assert.deepEqual(pre.routes.map(r=>r.id),[route])
  assert.deepEqual(pre.routes[0].missing,[])
  const run=await post('runs',201),h=run.result.harness,x=run.result.sections[route]
  console.log(skill,run.id,h?.harness_session_id)
  assert.equal(h?.source,'testpilot-harness')
  assert.equal(h.skill,skill)
  assert.equal(h.harness_profile,'headless-third-party')
  assert.ok(h.harness_session_id&&!seen.has(h.harness_session_id))
  seen.add(h.harness_session_id)
  assert.ok(check(x),'已连通，请复核业务字段或模型输出格式')
  console.log('PASS',route)
 } catch(e){console.error('FAIL',skill,e.message);process.exitCode=1}
}
