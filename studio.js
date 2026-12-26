(() => {
'use strict';
const $=id=>document.getElementById(id),e=escapeHtml;
const sample=`ĐỀ KIỂM TRA VẬT LÝ LỚP 11
PHẦN I. Trắc nghiệm
Câu 1. Đơn vị của tần số là gì?
A. Mét
B. Héc
C. Giây
D. Niutơn
Câu 2. Một sóng truyền với vận tốc 12 m/s và tần số 4 Hz. Bước sóng bằng bao nhiêu?
A. 3 m     B. 4 m     C. 8 m     D. 48 m
PHẦN II. Đúng / Sai
Câu 1. Một vật dao động điều hòa với chu kì $T=2\\,\\mathrm{s}$ và biên độ $A=4\\,\\mathrm{cm}$.
a) Tần số là 0,5 Hz.
b) Biên độ là 8 cm.
c) Tốc độ ở vị trí cân bằng là lớn nhất.
d) Vật đi được 4 cm trong một chu kì.
Đáp án: Đ S Đ S
PHẦN III. Trả lời ngắn
Câu 1. Một vật thực hiện 20 dao động trong 10 s. Tần số bằng bao nhiêu Hz?
Đáp án: 2
Lời giải: $f=\\frac{N}{t}=\\frac{20}{10}=2\\,\\mathrm{Hz}$.
BẢNG ĐÁP ÁN
PHẦN I
1.B 2.A`;
let mode='file',file,source,quiz=[],index=0,saved='',note='',request,serial=0,editId='';
const types={mcq:'Chọn đáp án',tf:'Đúng / Sai',short:'Trả lời ngắn'};
const report=(text,bad=false,id='readStatus')=>{const node=$(id);node.textContent=text;node.classList.toggle('bad',bad)};
function sourceMode(next){
  mode=next;
  $('dropzone').hidden=next!=='file';$('sourcePaste').hidden=next!=='paste';
  for(const id of ['file','paste'])$(id+'Mode').setAttribute('aria-pressed',next===id);
  report('');
}
for(const id of ['file','paste'])$(id+'Mode').onclick=()=>sourceMode(id);
function pick(f){
  if(!f||request)return;
  file=f;$('sourceName').textContent=f.name;$('sourceInfo').textContent=(f.size/1024/1024).toFixed(2)+' MB';$('pickLabel').textContent='Đổi tệp';report('');
}
$('sourceFile').onchange=ev=>pick(ev.target.files[0]);
$('dropzone').onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();$('sourceFile').click()}};
for(const name of ['dragover','dragleave','drop'])$('dropzone').addEventListener(name,evt=>{
  evt.preventDefault();$('dropzone').classList.toggle('over',name==='dragover');
  if(name==='drop')pick(evt.dataTransfer.files[0]);
});
const texTemplate="% !TeX program = xelatex\n\\documentclass[12pt,a4paper]{article}\n\\usepackage{fontspec,amsmath,amssymb,graphicx}\n\\usepackage[margin=22mm]{geometry}\n\\IfFontExistsTF{Times New Roman}{\\setmainfont{Times New Roman}}{\\setmainfont{DejaVu Serif}}\n\\setlength{\\parindent}{0pt}\n\\newif\\ifwithkey\n\\withkeyfalse % Đổi thành \\withkeytrue để in đáp án\n\\newcounter{question}\n\\newcounter{itemno}\n\\newenvironment{ex}[1][]{\\par\\medskip\\stepcounter{question}\\textbf{Câu \\if\\relax\\detokenize{#1}\\relax\\arabic{question}\\else#1\\fi. }\\ignorespaces}{\\par\\smallskip}\n\\newcommand{\\True}{\\ifwithkey\\textbf{[Đúng] }\\fi\\ignorespaces}\n\\newcommand{\\ChuaRo}{\\ifwithkey\\textbf{[?] }\\fi\\ignorespaces}\n\\newcommand{\\loigiai}[1]{\\ifwithkey\\par\\textit{Lời giải. }#1\\par\\fi}\n\\newcommand{\\shortans}[1]{\\par\\textbf{Trả lời}\\quad\\ifwithkey #1\\else\\dotfill\\fi}\n\\newcommand{\\donvi}[1]{\\quad #1}\n\\newcommand{\\hinh}[1]{\\par{\\centering\\IfFileExists{#1.png}{\\includegraphics[width=0.48\\linewidth]{#1.png}}{[Hình #1]}\\par}}\n\\makeatletter\n\\newcommand{\\choice}{\\setcounter{itemno}{0}\\def\\vlname{\\Alph{itemno}.}\\vlmore}\n\\newcommand{\\choiceTF}{\\setcounter{itemno}{0}\\def\\vlname{\\alph{itemno})}\\vlmore}\n\\newcommand{\\vlmore}{\\@ifnextchar\\bgroup{\\vlitem}{}}\n\\newcommand{\\vlitem}[1]{\\par\\stepcounter{itemno}\\textbf{\\vlname}\\enspace #1\\vlmore}\n\\makeatother\n\\title{TITLE_HERE}\n\\date{}\\author{}\n\\begin{document}\n\\maketitle\nBODY_HERE\n\\end{document}\n";
const code=$('txCode'),images=new Map();
let draft=false,ranges=[],timer,pg=1,pgRequest=0;
const snippets={frac:'\\frac{a}{b}',sqrt:'\\sqrt{x}',power:'x^{2}',sub:'x_{1}',vec:'\\vec{F}',correct:'\\True '};
$('txExample').innerHTML=TexView.render('$T=2\\pi\\sqrt{\\frac{\\ell}{g}}$');
function step(n){
  ['sourcePanel','txPanel','review','donePanel'].forEach((id,i)=>$(id).hidden=i!==n);
  document.querySelectorAll('.steps li').forEach((node,i)=>node.classList.toggle('now',n===i));
  $('stepReview').disabled=n!==1;
  window.scrollTo(0,0);
}
$('useSample').onclick=()=>{sourceMode('paste');$('sourcePaste').value=sample};
$('stopRead').onclick=()=>request?.abort();
$('adminLogoutBtn').addEventListener('click',()=>{request?.abort();clearSource();step(0)});
function clearSource(){
  clearTimeout(timer);source?.dispose?.();source=null;lastSource=null;serial++;pgRequest++;file=null;quiz=[];editId='';saved='';index=0;note='';draft=false;images.clear();ranges=[];
  for(const id of ['sourceFile','sourcePaste','scanTitle','txCode','txTitle'])$(id).value='';
  $('sourceName').textContent='Kéo đề vào đây hoặc chọn tệp';$('sourceInfo').textContent='PDF, DOCX, TXT, TEX · Tối đa 20 MB';$('pickLabel').textContent='Chọn tệp đề';
  for(const id of ['sourceView','editQuestion','questionList','txPreview','txText'])$(id).replaceChildren();
  $('txResume').hidden=true;$('txFixRaw').hidden=true;report('');
}
function checkDraft(){
 if(code.value.length>300000)throw Error('Mã đề quá dài.');
 return ExamTex.parseDraft(code.value,images);
}
function updatePreview(){
 clearTimeout(timer);const view=$('txPreview'),scroll=view.scrollTop;
 try{
   const {qs,ranges:rs}=checkDraft();ranges=rs;
   const n=qs.filter(q=>ExamReader.errors(q).length).length;
   const broken=qs.find(q=>q.repair);
   $('txAlert').hidden=!n;
   $('txAlert').textContent=n?(broken?'Dòng '+broken.repair.line+' · '+broken.warning+' ':'')+n+' câu cần kiểm tra. Bấm “Rà soát quiz” để sửa từng câu.':'';
   view.innerHTML=qs.map(ExamTex.preview).join('');view.scrollTop=scroll;
   report(qs.length+' câu · '+(n?n+' câu cần kiểm tra':'Đã nhận đủ đáp án')+(note?' · '+note:''),!!n,'txStatus');
   track(false);return qs;
 }catch(err){
   $('txAlert').hidden=false;$('txAlert').textContent=err.message;
   ranges=[];view.replaceChildren();const p=document.createElement('p');p.className='tx-info';p.textContent=err.message;view.append(p);report(err.message,true,'txStatus');return null;
 }
}
function track(move=true){
 const at=code.selectionStart,i=ranges.findIndex(([a,b])=>a<=at&&at<=b);
 $('txLine').textContent='Dòng '+code.value.slice(0,at).split('\n').length+(i>=0?' · Câu '+(i+1):'');
 const v=$('txPreview');v.querySelector('.active')?.classList.remove('active');
 const a=v.children[i];if(a){a.classList.add('active');if(move&&v.clientHeight){const r=a.getBoundingClientRect(),b=v.getBoundingClientRect();if(r.top<b.top||r.top>b.bottom-60)v.scrollTop+=r.top-b.top}}
}
code.oninput=()=>{clearTimeout(timer);timer=setTimeout(updatePreview,260);draft=true};
code.onkeyup=code.onclick=()=>track();
$('txPreview').onclick=ev=>{
 const art=ev.target.closest('[data-q]');if(!art)return;
 const r=ranges[+art.dataset.q];if(!r)return;
 code.focus({preventScroll:true});code.setSelectionRange(r[0],r[0]);
 code.scrollTop=Math.max(0,(code.value.slice(0,r[0]).split('\n').length-2)*parseFloat(getComputedStyle(code).lineHeight));track(false);
};
function replace(s,from=code.selectionStart,to=code.selectionEnd){
 code.setRangeText(s,from,to,'end');code.focus();draft=true;updatePreview();track();
}
document.querySelectorAll('[data-frag]').forEach(btn=>btn.onclick=()=>{
 const name=btn.dataset.frag;let s=snippets[name];
 const selected=code.value.slice(code.selectionStart,code.selectionEnd);
 if(name==='correct')s+=selected;
 else{
   if(selected)s=s.replace(name==='frac'?'{a}':name==='vec'?'{F}':'x',()=>['frac','vec'].includes(name)?'{'+selected+'}':selected);
   if(!((code.value.slice(0,code.selectionStart).match(/(?<!\\)\$/g)||[]).length%2))s='$'+s+'$';
 }
 replace(s);
});
function template(type,n){
 const q=ExamReader.normal({type,number:String(n),question:''},n-1);
 return ExamTex.serialize([q]);
}
$('txInsert').onchange=ev=>{
 const k=ev.target.value;if(!k)return;ev.target.value='';
 const n=(code.value.match(/\\begin\{ex\}/g)||[]).length+1;
 const s=k==='part'?'\\section*{PHẦN MỚI}':template(k,n);
 const at=ranges.find(([a,b])=>a<=code.selectionStart&&code.selectionStart<b)?.[1]??code.value.length;
 replace((at?'\n\n':'')+s+'\n',at,at);
};
async function originalPage(n){
 const mine=++pgRequest,root=$('txText');root.replaceChildren();
 $('txPages').hidden=!source?.page;
 if(!source?.page){root.textContent=source?.text||'Đề đang được soạn trực tiếp.';return}
 pg=Math.max(1,Math.min(n,source.count));$('txPrev').disabled=pg===1;$('txNext').disabled=pg===source.count;$('txPg').textContent='Trang '+pg+' / '+source.count;
 try{
   const c=await source.page(pg,1500);if(mine!==pgRequest)return;
   const img=new Image();img.src=c.toDataURL('image/jpeg',.91);img.alt='Trang '+pg;
   img.onclick=()=>{$('lightboxImg').src=img.src;$('lightboxModal').classList.remove('hidden')};
   root.append(img);$('txOriginal').scrollTop=0;
 }catch{if(mine===pgRequest)root.textContent='Không mở được trang.'}
}
function compare(show){
 $('txShow').setAttribute('aria-pressed',!show);$('txCompare').setAttribute('aria-pressed',show);
 $('txPreview').hidden=show;$('txOriginal').hidden=!show;if(show)originalPage(pg);
}
$('txShow').onclick=()=>compare(false);$('txCompare').onclick=()=>compare(true);
$('txPrev').onclick=()=>originalPage(pg-1);$('txNext').onclick=()=>originalPage(pg+1);
function editor(tex){
 code.value=tex;code.setSelectionRange(0,0);code.scrollTop=0;
 $('txTitle').value=$('scanTitle').value;draft=true;$('txResume').hidden=false;
 compare(false);step(1);$('txPreview').scrollTop=0;updatePreview();
}
$('txBack').onclick=()=>step(0);
$('txFixRaw').onclick=()=>{
 if(!source?.text)return;
 sourceMode('paste');$('sourcePaste').value=source.text;step(0);$('sourcePaste').focus();
 report('Sửa văn bản trích xuất rồi bấm Chuyển sang LaTeX. Bản nháp cũ vẫn có thể mở lại trước khi chuyển.');
};
$('txResume').onclick=()=>step(1);
$('writeNew').onclick=()=>{
 if(draft&&!confirm('Thay bản nháp đang soạn bằng đề mới?'))return;
 clearSource();$('scanGrade').value='';$('scanTitle').value='Đề kiểm tra Vật lý';editor('\\section*{PHẦN I. Trắc nghiệm}\n'+template('mcq',1));code.focus();
};
$('scanRun').onclick=async()=>{
 if(request)return;
 const pasted=mode==='paste',input=$('sourcePaste').value.trim(),chosen=file;
 if(pasted?!input:!chosen)return report('Hãy chọn tệp hoặc dán nội dung đề.',true);
 if(draft&&!confirm('Chuyển lại sẽ thay thế bản nháp đang sửa. Tiếp tục?'))return;
 request=new AbortController();const signal=request.signal;
 const tools=[...$('sourcePanel').querySelectorAll('button,input,textarea')].filter(n=>n.id!=='stopRead');
 tools.forEach(n=>n.disabled=true);$('stopRead').hidden=false;report('Đang mở tài liệu…');
 let src;
 try{
  src=pasted?{text:input}:await ExamSource.read(chosen,report,signal);
  signal.throwIfAborted();
  const raw=src.text.trim();
  if(!raw)throw Error('Không tìm thấy văn bản. Với bản scan, hãy nhận dạng chữ (OCR) trước rồi tải lại PDF hoặc Word.');
  if(raw.length>300000)throw Error('Đề quá dài. Hãy tách theo phần kèm đáp án.');
  const tex=src.isTex||/\\begin\{ex\}/.test(raw);
  let items=[],extra='';
  if(!tex){
    items=ExamReader.parse(raw).map(ExamTex.transform);
    if(!items.length){
      items=[ExamTex.transform(ExamReader.normal({type:'mcq',question:raw,warning:'Chưa tách được câu. Chia lại nội dung và điền đáp án.'},0))];
      extra='Chưa nhận ra số câu. Đã giữ văn bản trong một câu để sửa.';
    }
    const ns=raw.match(/^\s*câu\s*\d+/gim)?.length;
    if(ns&&ns!==items.length)extra='Nguồn có thể có '+ns+' câu. Hãy kiểm tra lại.';
    if(items.length>200)throw Error('Tối đa 200 câu mỗi lượt.');
    const seen=new Set();for(const q of items){const k=q.question.toLowerCase().replace(/\s+/g,' ');if(k&&seen.has(k))q.warning='Có thể trùng câu. '+(q.warning||'');seen.add(k)}
  }
  source?.dispose?.();source=src;src=null;images.clear();pg=1;pgRequest++;quiz=[];index=0;editId='';
  note=[source.note,extra].filter(Boolean).join(' ');
  const title=tex&&raw.match(/\\title\{([^{}\n]+)\}/)?.[1];
  $('scanTitle').value=title||(!pasted?chosen.name.replace(/\.\w+$/,''):tex||/^(?:câu\s*\d|phần\s)/i.test(raw)?'Đề kiểm tra Vật lý':raw.split('\n')[0].slice(0,100));
  const grade=($('scanTitle').value+' '+raw.slice(0,250)).match(/(?:lớp|vật l[ýí])\s*(1[012]|[6-9])\b/i)?.[1];
  $('scanGrade').value=grade?'Lớp '+grade:'';
  $('txFixRaw').hidden=tex;
  report('');editor(tex?ExamTex.body(raw):ExamTex.serialize(items,images));
 }catch(err){report(signal.aborted?'Đã hủy chuyển đổi.':err.message||'Không đọc được đề.',true)}
 finally{src?.dispose?.();request=null;$('stopRead').hidden=true;tools.forEach(n=>n.disabled=false)}
};
let reviewChanged=false;
function jumpToLine(line,block){
 const lines=code.value.split('\n'),n=Math.min(lines.length,Math.max(1,line));
 const pos=lines.slice(0,n-1).reduce((v,s)=>v+s.length+1,0);
 code.focus({preventScroll:true});
 code.setSelectionRange(block?.[0]??pos,block?.[1]??pos+lines[n-1].length);
 const h=parseFloat(getComputedStyle(code).lineHeight)||24;
 // Measure wrapped lines before the selected text on narrow screens.
 const style=getComputedStyle(code);
 const ruler=document.createElement('div');
 ruler.style.cssText='position:fixed;left:-99999px;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;';
 ruler.style.font=style.font;ruler.style.lineHeight=style.lineHeight;ruler.style.tabSize=style.tabSize;
 ruler.style.width=(code.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight))+'px';
 ruler.textContent=code.value.slice(0,code.selectionStart)+'|';document.body.append(ruler);
 code.scrollTop=Math.max(0,(ruler.offsetHeight||n*h)-4*h);ruler.remove();track(false);
 code.scrollIntoView({block:'nearest'});
}
function openReview(){
 const qs=updatePreview();
 if(!qs){
    $('txAlert').scrollIntoView({block:'center'});$('txAlert').focus({preventScroll:true});return;
 }
 // A syntax issue or malformed formula should be editable in the review form.
 const first=qs.findIndex(q=>q.repair);
 const math=qs.findIndex(q=>TexView.check(q).length);
 const other=qs.findIndex(q=>ExamReader.errors(q).length);
 quiz=qs;index=first>=0?first:math>=0?math:Math.max(0,other);
 reviewChanged=false;$('scanTitle').value=$('txTitle').value.trim();
 $('scanFilter').value='all';$('checkedExam').checked=false;report('',false,'reviewStatus');step(2);render();
 if(other!==-1)$('reviewIssues').scrollIntoView({block:'nearest'});
}
$('txApply').onclick=openReview;
$('stepReview').onclick=()=>{if(!$('txPanel').hidden)openReview()};
$('jumpIssue').onclick=()=>{
 const bad=quiz.map((q,i)=>ExamReader.errors(q).length?i:-1).filter(i=>i>=0);
 if(!bad.length)return;
 index=bad.find(i=>i>index)??bad[0];$('scanFilter').value='all';render();
 $('editQuestion').scrollIntoView({block:'start'});
};
$('backSource').onclick=()=>{
 const q=quiz[index],line=q?.repair?.line;
 let tex=code.value;
 const same=!reviewChanged&&tex.length>0;
 if(!same){
   const previous=new Map(images);images.clear();
   tex=ExamTex.serialize(quiz,images);
   for(const [id,data] of previous)if(!images.has(id)&&tex.includes('\\hinh{'+id+'}'))images.set(id,data);
 }
 editor(tex);
 const range=ranges[index];
 if(range){
   const n=same&&line?line:code.value.slice(0,range[0]).split('\n').length;
   jumpToLine(n,same&&line?null:[range[0],range[0]]);
   track(true);
 }
};
async function downloadTex(tex,title,assets){
 const pack=assets.size>0,full=texTemplate.replace('TITLE_HERE',()=>ExamTex.encode(title||'Đề kiểm tra Vật lý')).replace('BODY_HERE',()=>tex);
 const a=document.createElement('a');let blob=new Blob([full],{type:'application/x-tex;charset=utf-8'});
 if(pack){
   const z=new JSZip();z.file('de.tex',full);
   for(const [id,data] of assets){
     const img=new Image();img.src=data;await img.decode();
     const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);
     z.file(id+'.png',c.toDataURL('image/png').split(',')[1],{base64:true});
   }
   blob=await z.generateAsync({type:'blob'});
 }
 a.href=URL.createObjectURL(blob);a.download=(title||'De-vat-ly').replace(/[\\/:*?"<>|]/g,'-').slice(0,90)+(pack?'.zip':'.tex');
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('txDownload').onclick=()=>downloadTex(code.value,$('txTitle').value,images).catch(()=>report('Không xuất được tệp. Kiểm tra hình đính kèm.',true,'txStatus'));
window.downloadBankTex=id=>{
 const item=loadExamBank().find(x=>x.id===id);if(!item?.questions?.length)return;
 const pics=new Map(),tex=ExamTex.serialize(item.questions.map(ExamReader.normal),pics);
 downloadTex(tex,item.title,pics).catch(()=>alert('Không xuất được đề. Kiểm tra lại hình.'));
};

function filtered(problems){
  const f=$('scanFilter').value;
  return quiz.map((q,i)=>i).filter(i=>f==='all'||f===quiz[i].type||f==='needs'&&(problems?.[i]??ExamReader.errors(quiz[i])).length);
}
const opt=(v,t,sel)=>`<option value="${e(v)}" ${sel?'selected':''}>${e(t)}</option>`;
function menu(){
  const problems=quiz.map(ExamReader.errors),count=problems.filter(x=>x.length).length;
  if(!count&&$('scanFilter').value==='needs')$('scanFilter').value='all';
  $('reviewIssues').hidden=!count;
  const here=quiz[index],line=here?.repair?.line;
  $('issueLabel').textContent=(line?'Dòng '+line+' · ':'')+(problems[index]?.length?'Câu '+(index+1)+' cần sửa. ':'')+'Còn '+count+' câu cần kiểm tra trước khi lưu.';
  $('jumpIssue').hidden=count===1&&!!problems[index]?.length;
  $('summary').textContent=[quiz.length+' câu',...Object.keys(types).map(k=>quiz.filter(q=>q.type===k).length+' '+types[k].toLowerCase()),count+' cần kiểm tra'].join('   ·   ')+(note?' — '+note:'');
  $('summary').classList.toggle('bad',!!count||!!note);
  const panel=$('questionList');const before=panel.scrollTop;
  panel.innerHTML=filtered(problems).map(i=>`<button data-i="${i}" aria-pressed="${index===i}" class="${problems[i].length?'flag':''}"><span>${String(i+1).padStart(2,'0')}</span>${types[quiz[i].type]} ${problems[i].length?'<b>!</b>':''}</button>`).join('')||'<p>Không còn câu trong bộ lọc.</p>';
  panel.scrollTop=before;
  const ids=filtered(problems);$('prevQuestion').disabled=!ids.some(i=>i<index);$('nextQuestion').disabled=!ids.some(i=>i>index);
  $('proof').innerHTML=quiz[index]?ExamTex.preview(quiz[index],index):'';
  if($('issue'))$('issue').textContent=quiz[index]?ExamReader.errors(quiz[index]).join(' • '):'';
}
$('questionList').onclick=ev=>{const b=ev.target.closest('[data-i]');if(b){index=Number(b.dataset.i);render()}};
for(const id of ['scanGrade','scanTitle'])$(id).oninput=()=>{$('checkedExam').checked=false;report('',false,'reviewStatus');menu()};
$('scanFilter').onchange=()=>{index=filtered()[0]??-1;render()};
function jump(dir){const ids=filtered();index=(dir>0?ids.find(i=>i>index):ids.reverse().find(i=>i<index))??index;render()}
$('prevQuestion').onclick=()=>jump(-1);$('nextQuestion').onclick=()=>jump(1);
function changed(editCurrent=true){ reviewChanged=true;if(editCurrent&&quiz[index]?.repair)quiz[index].repair.edited=true;$('checkedExam').checked=false;report('',false,'reviewStatus');menu() }
let lastSource=null,lastPage;
async function original(n){
  if(source && source===lastSource && lastPage===n)return;
  lastSource=source;lastPage=n;
  const view=$('sourceView'),token=++serial;view.replaceChildren();
  if(!source?.page){view.textContent=source?.text||'Đang sửa bản lưu trong kho.';return}
  const pg=Math.min(source.count,Math.max(n||1,1));
  view.innerHTML=`<div class="pg"><button id="pgBack" ${pg===1?'disabled':''}>‹</button><span>Trang ${pg} / ${source.count}</span><button id="pgNext" ${pg===source.count?'disabled':''}>›</button></div>`;
  $('pgBack').onclick=()=>original(pg-1);$('pgNext').onclick=()=>original(pg+1);
  try{
    const c=await source.page(pg,1350);if(token!==serial)return;
    const img=new Image();img.src=c.toDataURL('image/jpeg',.88);img.alt='Xem trang '+pg;img.title='Phóng to';
    img.onclick=()=>{$('lightboxImg').src=img.src;$('lightboxModal').classList.remove('hidden')};view.append(img);
  }catch{if(token===serial)view.append('Không hiện được trang này.')}
}
function render(){
  const q=quiz[index],host=$('editQuestion');menu();
  if(!q){host.textContent='Chọn một câu hoặc thay đổi bộ lọc.';return}
  const rows=q.type==='tf'?q.statements:q.options;
  host.innerHTML=`<div class="editHead"><strong>Câu ${index+1} / ${quiz.length}</strong><select id="editType" aria-label="Dạng câu">${Object.keys(types).map(t=>opt(t,types[t],q.type===t)).join('')}</select><button id="deleteQuestion" aria-label="Xóa câu">Xóa</button></div>
  <p id="issue" class="bad"></p>
  ${q.repair?`<details class="repairSource"><summary>Xem mã gốc của câu này · dòng ${q.repair.line}</summary><pre>${e(q.repair.raw)}</pre></details>`:''}${q.warning?'<button class="link" id="approve">Đã kiểm tra lưu ý này</button>':''}
  <div class="line2"><label>Phần<input data-k="section" value="${e(q.section)}"></label><label>Số câu gốc<input data-k="number" value="${e(q.number)}"></label></div>
  <label>Nội dung<textarea data-k="question" rows="3">${e(q.question)}</textarea></label>
  ${q.figure?`<img class="crop" alt="Hình đính kèm" src="${e(q.figure)}"><button id="removeImage">Gỡ hình</button>`:''}
  <label class="link">${q.figure?'Thay hình':'Thêm hình cho câu hỏi'}<input id="attach" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>
  ${rows?`<b>${q.type==='tf'?'Đánh dấu đúng / sai từng ý':'Chọn phương án đúng'}</b>${rows.map((o,j)=>`<div class="answerLine">
    ${q.type==='tf'?`<select aria-label="Đáp án ý ${j+1}" data-flag="${j}">${opt('','—',q.answers[j]==null)+opt('1','Đúng',q.answers[j]===true)+opt('0','Sai',q.answers[j]===false)}</select>`:`<label><input type="radio" name="key" value="${j}" ${q.correct===j?'checked':''}> ${'ABCDEF'[j]}</label>`}
    <textarea rows="1" aria-label="Nội dung ý ${j+1}" data-row="${j}">${e(o)}</textarea>
    <button data-cut="${j}" aria-label="Xóa ý ${j+1}" ${rows.length<=2?'disabled':''}>×</button></div>`).join('')}
    <button id="addRow" ${rows.length>=(q.type==='mcq'?6:10)?'disabled':''}>+ Thêm ý</button>`:`<div class="line2"><label>Đáp án ngắn<input data-k="answer" value="${e(q.answer)}"></label><label>Đơn vị<input data-k="unit" value="${e(q.unit)}"></label></div>`}
  <label>Lời giải nếu có<textarea rows="2" data-k="explanation">${e(q.explanation)}</textarea></label>`;
  menu();original(q.page);
  const active=$('questionList').querySelector('[aria-pressed=true]');if(active){const p=active.parentElement;if(active.offsetTop<p.scrollTop||active.offsetTop+active.offsetHeight>p.scrollTop+p.clientHeight)p.scrollTop=active.offsetTop}
  $('editType').onchange=ev=>{
    if(!confirm('Đổi dạng câu và nhập lại đáp án cho câu này?')){ev.target.value=q.type;return}
    const next=ExamReader.normal({...q,type:ev.target.value,statements:rows,options:rows,correct:-1,answer:'',answers:[]},index);
    if(q.repair)next.repair=q.repair;
    quiz[index]=next;changed();render();
  };
  if($('approve'))$('approve').onclick=()=>{delete q.warning;delete q.repair;changed();render()};
  $('deleteQuestion').onclick=()=>{if(confirm('Bỏ câu này khỏi đề?')){quiz.splice(index,1);index=Math.min(index,quiz.length-1);$('scanFilter').value='all';changed(false);render()}};
  if($('removeImage'))$('removeImage').onclick=()=>{delete q.figure;changed();render()};
  $('attach').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;try{q.figure=ExamSource.figure(await ExamSource.image(f));changed();render()}catch{report('Không đọc được ảnh.',true,'reviewStatus')}};
  if(rows){
    $('addRow').onclick=()=>{rows.push('');q.answers?.push(null);changed();render()};
    host.querySelectorAll('[data-cut]').forEach(b=>b.onclick=()=>{
      const j=+b.dataset.cut;rows.splice(j,1);
      if(q.answers)q.answers.splice(j,1);else if(q.correct===j)q.correct=-1;else if(q.correct>j)q.correct--;
      changed();render();
    });
  }
  host.oninput=ev=>{
    const el=ev.target,d=el.dataset;
    if(d.k)q[d.k]=el.value;
    else if(d.row!=null)rows[+d.row]=el.value;
    else if(d.flag!=null)q.answers[+d.flag]=el.value===''?null:el.value==='1';
    else if(el.name==='key')q.correct=Number(el.value);
    else return;
    changed();
  };
}
$('newQuestion').onclick=()=>{index=Math.max(0,index+1);quiz.splice(index,0,ExamReader.normal({type:'mcq'},index));$('scanFilter').value='all';changed();render()};

$('saveBank').onclick=()=>{
  const title=$('scanTitle').value.trim(),grade=$('scanGrade').value;
  const fail=msg=>{report(msg,true,'reviewStatus');if(!title||!grade){const el=!title?$('scanTitle'):$('scanGrade');el.focus();report(msg,true,'summary')}};
  if(!title||!grade||!quiz.length)return fail(!title?'Nhập tên đề trước khi lưu.':!grade?'Chọn khối lớp trước khi lưu.':'Hãy thêm ít nhất một câu.');
  const bad=quiz.findIndex(q=>ExamReader.errors(q).length);
  if(bad>=0){index=bad;$('scanFilter').value='needs';render();$('editQuestion').scrollIntoView({block:'center'});return fail('Hãy sửa các câu cần kiểm tra trước khi lưu.')}
  if(!$('checkedExam').checked)return fail('Hãy xác nhận bạn đã đối chiếu đề.');
  const questions=quiz.map(({page,box,warning,repair,...q})=>q);
  const bank=loadExamBank(),id=editId||'scan_'+Date.now();
  const exam={id,title,grade,createdAt:new Date().toLocaleDateString('vi-VN'),questions,imported:true};
  $('ebFilterGrade').value='all';$('ebSearchInput').value='';
  try{saveExamBank([exam,...bank.filter(item=>item.id!==id)])}
  catch{return fail('Bộ nhớ kho đã đầy. Sao lưu kho trước khi dọn bớt hoặc giảm ảnh.')}
  saved=id;$('doneTitle').textContent='Đã lưu “'+title+'”';$('doneMeta').textContent=grade+' · '+questions.length+' câu · Lưu trên trình duyệt này. Hãy xuất JSON để sao lưu.';
  step(3);clearSource();saved=id;
};
$('again').onclick=()=>{clearSource();sourceMode('file');step(0)};
$('toBank').onclick=()=>switchTab('exambank');
$('toPush').onclick=()=>{switchTab('exambank');openExamBankPreview(saved)};
window.editSavedExam=id=>{
  const item=loadExamBank().find(x=>x.id===id);if(!item?.questions?.length)return;
  if(draft&&!confirm('Đóng bản nháp hiện tại để sửa đề đã lưu?'))return;
  clearSource();reviewChanged=true;editId=id;quiz=item.questions.map(ExamReader.normal);$('scanTitle').value=item.title;$('scanGrade').value=item.grade;
  $('checkedExam').checked=false;$('scanFilter').value='all';report('',false,'reviewStatus');switchTab('scan');draft=true;step(2);render();
};
})();
