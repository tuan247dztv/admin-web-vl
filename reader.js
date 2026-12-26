/* Convert source material to the existing exam-bank schema. No guessed answers. */
(function (root) {
'use strict';
const clean=s=>String(s??'').trim();
function truth(v){
  if(typeof v==='boolean') return v;
  const key=clean(v).toLowerCase().replace(/[.)]/g,'');
  return /^(đ|d|đúng|dung|true|t|1)$/.test(key)?true:/^(s|sai|false|f|0)$/.test(key)?false:null;
}
function flags(s){
  return (clean(s).replace(/[a-d][).:]\s*/gi,'').match(/đúng|dung|sai|true|false|[đdsft01]/gi)||[]).map(truth);
}
function normal(q,i){
  const type=['mcq','tf','short'].includes(q.type)?q.type:'mcq';
  const out={type,number:clean(q.number)||String(i+1),section:clean(q.section),question:clean(q.question),explanation:clean(q.explanation)};
  if(type==='mcq'){
    out.options=Array.isArray(q.options)?q.options.map(clean):[];
    const key=clean(q.key).toUpperCase();
    out.correct=Number.isInteger(q.correct)?q.correct: /^[A-F]$/.test(key)?key.charCodeAt(0)-65:-1;
    if(!out.options.length)out.options=['','','',''];
  }else if(type==='tf'){
    out.statements=Array.isArray(q.statements)?q.statements.map(clean):[];
    if(!out.statements.length)out.statements=['','','',''];
    const answers=Array.isArray(q.answers)&&q.answers.length?q.answers.map(truth):flags(q.key);
    out.answers=out.statements.map((_,j)=>answers[j]??null);
  }else{
    out.answer=clean(q.answer??q.key); out.unit=clean(q.unit);
  }
  if(q.warning)out.warning=clean(q.warning);
  if(q.figure&&/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(q.figure))out.figure=q.figure;
  if(Number(q.page)>0)out.page=Number(q.page);
  if(Array.isArray(q.box)&&q.box.length===4)out.box=q.box.map(Number);
  return out;
}
function errors(q){
  const list=[];
  if(!q.question.trim())list.push('Thiếu nội dung');
  if(!clean(q.number))list.push('Thiếu số câu');
  if(q.type==='mcq'){
    if(q.options.length<2||q.options.length>6||q.options.some(x=>!x.trim()))list.push(q.options.length>6?'Giảm còn tối đa 6 phương án':'Cần ít nhất 2 phương án và không để trống ý nào');
    if(!Number.isInteger(q.correct)||q.correct<0||q.correct>=q.options.length)list.push('Thiếu đáp án');
  }else if(q.type==='tf'){
    if(q.statements.length<2||q.statements.length>10)list.push('Cần từ 2 đến 10 mệnh đề');
    if(q.statements.some(x=>!x.trim()))list.push('Thiếu mệnh đề');
    if(q.statements.some((_,i)=>typeof q.answers[i]!=='boolean'))list.push('Thiếu đáp án Đ/S');
  }else if(!q.answer.trim())list.push('Thiếu đáp án ngắn');
  if(q.warning)list.push(q.warning);
  if(root.TexView)list.push(...root.TexView.check(q));
  return list;
}
const kind=h=>/trả lời ngắn/i.test(h)?'short':/nhiều (lựa chọn|phương án)/i.test(h)?'mcq':/đúng\s*[/–-]?\s*sai|đúng hay sai|phần\s+(ii|2)\b/i.test(h)?'tf':/trả lời ngắn|phần\s+(iii|3)\b/i.test(h)?'short':'mcq';
function parse(raw){
  const text=clean(raw).normalize('NFC').replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ').replace(/[\u200b\ufeff]/g,'');
  const qs=[],keys=new Map(),ordered=[],conflicts=new Set();
  let current,section='',mode='mcq',keyMode=false,answerSection='',nums=[],pending='',explain=false;
  function put(n,v){
    const k=answerSection+'|'+n;
    if(keys.has(k)&&keys.get(k)!==v)conflicts.add(k);
    keys.set(k,clean(v));
  }
  function keyLine(line){
    const cols=line.replace(/^(câu\s*(hỏi)?|đáp án|đ\/a|đ[aá])\s*[:\-]?\s*/i,'').split(/[\t |;]+/).filter(Boolean);
    if(nums.length && cols.length===nums.length){nums.forEach((n,i)=>put(n,cols[i]));nums=[];return}
    if(cols.length>=2&&cols.every((x,j)=>/^\d+$/.test(x)&&(!j||+x===+cols[j-1]+1))){nums=cols;return}
    const pairs=[...line.matchAll(/(?:^|[,\s;|])(?:câu\s*)?(\d{1,3})\s*[.:\-)]?\s*([A-F]|[đds]{2,8}|[-+]?\d+(?:[.,]\d+)?)(?=$|[\s;,|])/giu)];
    if(pairs.length){pairs.forEach(m=>put(m[1],m[2]));return}
    if(cols.length&&cols.every(c=>/^[A-F]$/i.test(c)))ordered.push(...cols);
  }
  function finish(){
    if(!current)return;
    const q=current;current=null;
    const raw=q.lines.join('\n').trim();
    const lines=raw.replace(/\$[^$\n]+\$/g,x=>'~'.repeat(x.length));
    let opts=[...lines.matchAll(/(?<!\S)((?:[*✓]\s*)?)([A-Fa-f])[ \t]*[.)：:][ \t]*(?=\S|\n)/g)];
    // Ignore sentence endings such as “2 A.” inside a physics question.
    const first=opts.findIndex(m=>m[2].toLowerCase()==='a');
    if(first<0)opts=[];else{
      opts=opts.slice(first);
      const chosen=[];
      for(const m of opts){
        const j=m[2].toUpperCase().charCodeAt(0)-65;
        if(j===chosen.length)chosen.push(m);
        else if(j===0&&chosen.length===1&&/(?:^|\n)[ \t]*$/.test(lines.slice(0,m.index)))chosen[0]=m;
        else if(j>chosen.length)break;
      }
      if(chosen.length>=2)opts=chosen;
    }
    const looksTf=opts.length&&opts.every(m=>m[2]===m[2].toLowerCase())&&!/^[A-F]$/i.test(q.key);
    let type=q.mode==='short'?'short':(q.mode==='tf'||looksTf)?'tf':opts.length?'mcq':q.key&&!/^[A-F]$/i.test(q.key)?'short':q.mode;
    if(type==='short')opts=[];
    const parts=opts.map((m,i)=>raw.slice(m.index+m[0].length,opts[i+1]?.index??lines.length).trim());
    const marks=opts.map((m,i)=>m[1].trim()||/[*✓]$/.test(parts[i])?i:-1).filter(x=>x!==-1);
    const body=raw.slice(0,opts[0]?.index??lines.length).trim();
    const base={number:q.number,section:q.section,type,question:body,explanation:q.explanation.trim(),key:q.key};
    if(type==='mcq'){
      parts.forEach((p,i)=>{if(/^\[Đúng\]/i.test(p)&&!marks.includes(i))marks.push(i)});
      base.options=parts.map(p=>p.replace(/^\[Đúng\]\s*/i,'').replace(/\s*[*✓]$/,''));
      if(marks.length===1){
        const marked='ABCDEF'[marks[0]];
        if(base.key&&base.key.toUpperCase()!==marked)base.warning='Dấu chọn khác đáp án';
        if(!base.key)base.key=marked;
      }else if(marks.length>1)base.warning='Có nhiều phương án được đánh dấu';
    }
    if(type==='tf'){
      base.statements=parts.map(p=>p.replace(/\s*[\[(](đúng|sai|đ|s)[\])]$/i,''));
      if(!base.key&&parts.some(p=>/^\[Đúng\]/i.test(p))){
        base.answers=parts.map(p=>/^\[Đúng\]/i.test(p)?true:null);
        base.statements=base.statements.map(p=>p.replace(/^\[Đúng\]\s*/i,''));
      }else if(!base.key)base.answers=parts.map(p=>truth(p.match(/[\[(](đúng|sai|đ|s)[\])]$/i)?.[1]));
    }
    if(opts.some((m,i)=>m[2].toUpperCase()!=='ABCDEF'[i]))base.warning='Thứ tự phương án chưa rõ';
    if(/\[HÌNH\]|theo hình|hình (vẽ|bên|dưới)|đồ thị (sau|bên)/i.test(lines))base.warning='Đối chiếu hình với bản gốc';
    qs.push(base);
  }
  for(let line of text.split('\n')){
    line=line.trim(); if(!line)continue;
    const head=line.match(/^phần\s+(IV|III|II|I|[1-4])\b/i);
    if(head){
      finish();const part=head[1].toUpperCase();
      if(keyMode){answerSection=part;nums=[]}
      else{mode=kind(line);section=line;pending=part}
      continue;
    }
    if(/^(?:bảng\s+|hướng dẫn\s+)?(?:đáp án|đáp số)(?:\s+(?:chi tiết|tham khảo|và hướng dẫn.*|mã đề.*))?\s*[:.]?\s*$/i.test(line)||/^(?:bảng\s+)?đáp án\s*[:\-]?\s*(?:câu\s*)?1\s*[-.:)]?\s*[a-fđs]/i.test(line)||/^câu\s+1\s+2(?:\s+3|\s*$)/i.test(line)){
      finish();keyMode=true;line=line.replace(/^(?:bảng\s+)?đáp án\s*[:\-]?\s*/i,'');if(line)keyLine(line);continue;
    }
    if(keyMode){keyLine(line);continue}
    if(current&&current.mode==='mcq'&&/^đáp án\s*[:：]\s*[a-f](?:[\s,;|]+[a-f])+\s*$/i.test(line)){
      finish();keyMode=true;keyLine(line.replace(/[,;]+/g,' '));continue;
    }
    if(current?.mode==='short'&&/^trả lời\s*[:：]?\s*[-+]?\d/i.test(line))line=line.replace(/^trả lời\s*[:：]?\s*/i,'Đáp án: ');

    const start=line.match(/^(?:câu\s*(\d{1,3})\s*[:.)\-–]?|(\d{1,3})[.)])\s*(.*)$/iu);
    if(start){
      finish();current={number:start[1]||start[2],lines:[],section,mode,key:'',explanation:''};explain=false;line=start[3];
    }
    if(!current||!line)continue;
    const key=line.match(/(?:^|\s)(?:đáp án(?: đúng)?|đáp số|đa)(?:\s+là)?\s*[:：-]\s*(.+)$/i)
      ||line.match(/^(?:chọn|đáp án(?: đúng)?|đa)(?:\s+là)?\s*[:：]?\s+([a-f])\.?$/i)
      ||line.match(/^(?:đáp án|đáp số)(?:\s+là)?\s+([-+]?\d+(?:[.,]\d+)?|[đds ]+)$/i);
    if(key && (key.index===0||/[:：]/.test(key[0]))){
      current.key=key[1].trim().replace(/^([a-f])\.$/i,'$1');
      line=line.slice(0,key.index).trim();
    }
    if(/^(?:lời giải|giải thích|hướng dẫn giải)\b/iu.test(line)){explain=true;line=line.replace(/^(?:lời giải|giải thích|hướng dẫn giải)[.:\s]*/i,'')}
    if(explain)current.explanation+='\n'+line;
    else if(line)current.lines.push(line);
  }
  finish();
  return qs.map((q,i)=>{
    const part=q.section.match(/^phần\s+(\w+)/i)?.[1].toUpperCase()||'';
    const specific=part+'|'+q.number, common='|'+q.number;
    const ambiguous=qs.filter(x=>x.number===q.number).length>1;
    const v=keys.get(specific)??(!ambiguous?keys.get(common):'');
    const k=v||(ordered.length===qs.length?ordered[i]:'');
    if(conflicts.has(specific)||(!ambiguous&&conflicts.has(common))||(k&&q.key&&k.toLowerCase()!==q.key.toLowerCase()))q.warning='Đáp án mâu thuẫn';
    if(!q.key)q.key=k;
    if(k&&q.type==='tf'&&q.answers){
      const table=flags(k);
      if(q.answers.some((a,j)=>a!==null&&a!==table[j]))q.warning='Đáp án mâu thuẫn';
      delete q.answers;
    }
    return normal(q,i);
  });
}
root.ExamReader={parse,normal,errors};
})(typeof window==='undefined'?globalThis:window);
