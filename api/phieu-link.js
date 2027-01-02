module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const fail=(n,code)=>res.status(n).json({ok:false,code})
 if(req.method!=='POST')return fail(405,'method')
 const key=req.headers['x-phieu-key']||''
 const {id,data}=req.body||{}
 if(!/^[!-~]{16,128}$/.test(key))return fail(403,'key')
 if(typeof id!=='string'||!/^[-_a-zA-Z0-9]{43}$/.test(id)||typeof data!=='string'||data.length>270000||!/^[-_a-zA-Z0-9]{64,}$/.test(data))return fail(400,'format')
 try{
  const r=await fetch('https://www.thanhtuan.click/api/phieu/',{method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),headers:{'Content-Type':'application/json','X-Phieu-Key':key},body:JSON.stringify({id,data})})
  const out=await r.json().catch(()=>null)
  if(!out||typeof out.ok!=='boolean')return fail(502,'student_api')
  if(!r.ok||!out.ok)return fail(r.ok?502:r.status,out.code||'student')
  return res.status(200).json({ok:true})
 }catch{return fail(502,'upstream')}
}
