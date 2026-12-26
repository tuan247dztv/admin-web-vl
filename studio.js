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
Câu 1. Một vật dao động điều hòa với chu kì 2 s và biên độ 4 cm.
a) Tần số là 0,5 Hz.
b) Biên độ là 8 cm.
c) Tốc độ ở vị trí cân bằng là lớn nhất.
d) Vật đi được 4 cm trong một chu kì.
Đáp án: Đ S Đ S
PHẦN III. Trả lời ngắn
Câu 1. Một vật thực hiện 20 dao động trong 10 s. Tần số bằng bao nhiêu Hz?
Đáp án: 2
BẢNG ĐÁP ÁN
PHẦN I
1.B 2.A`;
let mode='file',file,source,quiz=[],index=0,saved='',note='',request,serial=0,editId='';
const types={mcq:'Chọn đáp án',tf:'Đúng / Sai',short:'Trả lời ngắn'};
const report=(text,bad=false,id='readStatus')=>{const node=$(id);node.textContent=text;node.classList.toggle('bad',bad)};
const isAI=()=>document.querySelector('input[name=method]:checked').value==='ai';
function sourceMode(next){
  mode=next;
  $('dropzone').hidden=next!=='file';$('sourcePaste').hidden=next!=='paste';
  for(const id of ['file','paste'])$(id+'Mode').setAttribute('aria-pressed',next===id);
  report('');
}
function step(n){
  ['sourcePanel','review','donePanel'].forEach((id,i)=>$(id).hidden=i!==n);
  document.querySelectorAll('.steps li').forEach((node,i)=>node.classList.toggle('now',n===i));
  window.scrollTo(0,0);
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
const updateMethod=()=>{$('aiSettings').hidden=!isAI();report('')};
document.querySelectorAll('input[name=method]').forEach(r=>r.onchange=updateMethod);
$('useSample').onclick=()=>{
  sourceMode('paste');$('sourcePaste').value=sample;
  document.querySelector('input[name=method][value=local]').checked=true;updateMethod();
};
try{$('scanEndpoint').value=localStorage.getItem('vl_reader_endpoint')||''}catch{}
async function invokeAI(src,signal){
  const endpoint=$('scanEndpoint').value.trim();
  if(endpoint&&!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint))throw Error('Đường dẫn phải là ứng dụng Apps Script kết thúc bằng /exec.');
  if(!endpoint&&location.protocol==='file:')throw Error('Hãy cấu hình Apps Script hoặc chạy trên Vercel.');
  if(endpoint&&!confirm('Gửi đề và mã nhập đến ứng dụng Apps Script bạn đã chọn? Chỉ tiếp tục khi đây là địa chỉ do bạn quản lý.'))throw Error('Đã hủy gửi đề.');
  const body=JSON.stringify({pin:$('scanPass').value,code:$('scanCode').value.trim(),text:src.text||'',files:src.files||[]});
  if(new Blob([body]).size>4100000||src.text?.length>150000)throw Error('Đề quá dài. Hãy chia theo phần, kèm đáp án.');
  let response;
  try{response=await fetch(endpoint||'./api/read-exam',{method:'POST',headers:{'Content-Type':endpoint?'text/plain;charset=utf-8':'application/json'},body,signal,credentials:'omit',referrerPolicy:'no-referrer'})}
  catch(err){if(signal.aborted)throw err;throw Error('Không kết nối được công cụ đọc đề. Kiểm tra URL Apps Script hoặc API trên Vercel.')}
  let data;
  try{data=await response.json()}catch{throw Error('Chưa có máy chủ AI. Hãy cấu hình kết nối hoặc chọn Đọc trên máy.')}
  if(data.error)throw Error(data.error);
  if(!Array.isArray(data.questions)||!data.questions.length)throw Error(data.warning||'AI chưa đọc được câu hỏi. Kiểm tra mã đề và tệp.');
  try{localStorage.setItem('vl_reader_endpoint',endpoint)}catch{}
  return data;
}
$('stopRead').onclick=()=>request?.abort();
$('adminLogoutBtn').addEventListener('click',()=>{request?.abort();$('scanPass').value='';clearSource();step(0)});
function clearSource(){
  source?.dispose?.();source=null;lastSource=null;serial++;file=null;quiz=[];editId='';saved='';index=0;note='';
  for(const id of ['sourceFile','sourcePaste','scanTitle','scanCode'])$(id).value='';
  $('sourceName').textContent='Kéo đề vào đây hoặc chọn tệp';$('sourceInfo').textContent='PDF, DOCX, TXT, JPG, PNG, WEBP · Tối đa 20 MB';$('pickLabel').textContent='Chọn tệp đề';
  $('sourceView').replaceChildren();$('editQuestion').replaceChildren();$('questionList').replaceChildren();report('');
}
$('scanRun').onclick=async()=>{
  if(request)return;
  const ai=isAI(),pasted=mode==='paste',input=$('sourcePaste').value.trim(),chosen=file;
  if(ai&&!$('scanPass').value)return report('Nhập mã bảo vệ máy chủ AI hoặc chọn Đọc trên máy.',true);
  if(pasted?!input:!chosen)return report('Chọn tệp hoặc dán nội dung đề trước.',true);
  if(!ai&&$('scanCode').value.trim())return report('Chọn Gemini để lọc theo mã đề, hoặc xóa ô mã và chỉ dán một đề.',true);
  if(quiz.length&&!confirm('Đọc lại sẽ thay bản nháp đang sửa. Tiếp tục?'))return;
  request=new AbortController();const {signal}=request;
  const timer=setTimeout(()=>request?.abort(),160000);
  const controls=[...$('sourcePanel').querySelectorAll('button,input,textarea')].filter(n=>n.id!=='stopRead');
  controls.forEach(n=>n.disabled=true);$('stopRead').hidden=false;report('Đang mở tài liệu…');
  let src;
  const check=()=>{if(signal.aborted)throw Error('Đã dừng đọc hoặc hết thời gian.')};
  try{
    src=pasted?{text:input}:await ExamSource.read(chosen,ai,report);
    check();
    if(src.text?.length>150000)throw Error('Đề quá dài. Hãy tách thành các phần nhỏ kèm đáp án.');
    if(!ai&&!src.text?.trim())throw Error('Không tìm thấy lớp chữ. Dùng Gemini để đọc bản scan.');
    report(ai?'Gemini đang đối chiếu đề và đáp án…':'Đang tách câu hỏi…');
    const data=ai?await invokeAI(src,signal):{questions:ExamReader.parse(src.text)};
    check();
    if(!data.questions.length)throw Error('Không tìm thấy câu. Thử mẫu có “Câu 1.” và các lựa chọn A. B. C. D. hoặc dùng AI.');
    if(data.questions.length>200)throw Error('Tối đa 200 câu mỗi lượt. Hãy chia đề kèm đáp án.');
    const items=data.questions.map(ExamReader.normal);
    if(src.page&&ai){
      for(const q of items){
        check();
        if(q.box?.length&&q.page){
          try{q.figure=ExamSource.figure(await src.page(q.page),q.box);q.warning=[q.warning,'Kiểm tra vùng hình đã cắt'].filter(Boolean).join(' · ')}
          catch{q.warning='Cần đính kèm lại hình của câu này'}
        }
      }
    }
    const repeated=new Set();
    for(const q of items){
      const key=q.question.toLowerCase().replace(/\s+/g,' ').trim();
      if(repeated.has(key))q.warning='Có thể trùng câu. '+(q.warning||'');
      repeated.add(key);
    }
    const ns=src.text?.match(/^\s*câu\s*\d+/gim)?.length;
    const total=Number(data.total)||ns;
    note=[src.note,data.warning,total&&total!==items.length?'Nguồn có thể có '+total+' câu. Hãy so lại số lượng.':'',!ai&&src.page?'Kiểm tra hình và ký hiệu trong PDF.':''].filter(Boolean).join(' ');
    check();source?.dispose?.();source=src;src=null;quiz=items;index=0;editId='';
    $('scanTitle').value=String(data.title||(!pasted?chosen.name.replace(/\.\w+$/,''):input.split('\n')[0].slice(0,100))).trim();
    const grade=String(data.grade||'').match(/1[012]|[6-9]/)?.[0]||($('scanTitle').value+' '+(source.text||'').slice(0,130)).match(/(?:lớp|vật l[ýí])\s*(1[012]|[6-9])\b/i)?.[1];
    $('scanGrade').value=grade?'Lớp '+grade:'';
    $('scanFilter').value='all';$('checkedExam').checked=false;report('');report('',false,'reviewStatus');step(1);render();
  }catch(err){report(signal.aborted?'Đã hủy hoặc hết thời gian.':err.message||'Không thể đọc đề.',true)}
  finally{src?.dispose?.();clearTimeout(timer);request=null;$('stopRead').hidden=true;controls.forEach(n=>n.disabled=false)}
};
function filtered(){
  const f=$('scanFilter').value;
  return quiz.map((q,i)=>i).filter(i=>f==='all'||f===quiz[i].type||f==='needs'&&ExamReader.errors(quiz[i]).length);
}
const opt=(v,t,sel)=>`<option value="${e(v)}" ${sel?'selected':''}>${e(t)}</option>`;
function menu(){
  const count=quiz.filter(q=>ExamReader.errors(q).length).length;
  $('summary').textContent=[quiz.length+' câu',...Object.keys(types).map(k=>quiz.filter(q=>q.type===k).length+' '+types[k].toLowerCase()),count+' cần kiểm tra'].join('   ·   ')+(note?' — '+note:'');
  $('summary').classList.toggle('bad',!!count||!!note);
  const panel=$('questionList');const before=panel.scrollTop;
  panel.innerHTML=filtered().map(i=>`<button data-i="${i}" aria-pressed="${index===i}" class="${ExamReader.errors(quiz[i]).length?'flag':''}"><span>${String(i+1).padStart(2,'0')}</span>${types[quiz[i].type]} ${ExamReader.errors(quiz[i]).length?'<b>!</b>':''}</button>`).join('')||'<p>Không còn câu trong bộ lọc.</p>';
  panel.scrollTop=before;
  const ids=filtered();$('prevQuestion').disabled=ids.indexOf(index)<=0;$('nextQuestion').disabled=ids.indexOf(index)<0||ids.indexOf(index)===ids.length-1;
  if($('issue'))$('issue').textContent=quiz[index]?ExamReader.errors(quiz[index]).join(' • '):'';
}
$('questionList').onclick=ev=>{const b=ev.target.closest('[data-i]');if(b){index=Number(b.dataset.i);render()}};
for(const id of ['scanGrade','scanTitle'])$(id).oninput=()=>{$('checkedExam').checked=false};
$('scanFilter').onchange=()=>{index=filtered()[0]??-1;render()};
function jump(dir){const ids=filtered();index=ids[ids.indexOf(index)+dir]??index;render()}
$('prevQuestion').onclick=()=>jump(-1);$('nextQuestion').onclick=()=>jump(1);
function changed(){ $('checkedExam').checked=false;report('',false,'reviewStatus');menu() }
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
  <p id="issue" class="bad"></p>${q.warning?'<button class="link" id="approve">Đã kiểm tra lưu ý này</button>':''}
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
    quiz[index]=ExamReader.normal({...q,type:ev.target.value,statements:rows,options:rows,correct:-1,answer:'',answers:[]},index);changed();render();
  };
  if($('approve'))$('approve').onclick=()=>{delete q.warning;changed();render()};
  $('deleteQuestion').onclick=()=>{if(confirm('Bỏ câu này khỏi đề?')){quiz.splice(index,1);index=Math.min(index,quiz.length-1);$('scanFilter').value='all';changed();render()}};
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
$('backSource').onclick=()=>step(0);
$('saveBank').onclick=()=>{
  const title=$('scanTitle').value.trim(),grade=$('scanGrade').value;
  const fail=msg=>report(msg,true,'reviewStatus');
  if(!title||!grade||!quiz.length)return fail('Cần tên đề, khối lớp và ít nhất một câu.');
  const bad=quiz.findIndex(q=>ExamReader.errors(q).length);
  if(bad>=0){index=bad;$('scanFilter').value='needs';render();$('editQuestion').scrollIntoView({block:'center'});return fail('Hãy sửa các câu cần kiểm tra trước khi lưu.')}
  if(!$('checkedExam').checked)return fail('Hãy xác nhận bạn đã đối chiếu đề.');
  const questions=quiz.map(({page,box,warning,...q})=>q);
  const bank=loadExamBank(),id=editId||'scan_'+Date.now();
  const exam={id,title,grade,createdAt:new Date().toLocaleDateString('vi-VN'),questions,imported:true};
  $('ebFilterGrade').value='all';$('ebSearchInput').value='';
  try{saveExamBank([exam,...bank.filter(item=>item.id!==id)])}
  catch{return fail('Bộ nhớ kho đã đầy. Sao lưu kho trước khi dọn bớt hoặc giảm ảnh.')}
  saved=id;$('doneTitle').textContent='Đã lưu “'+title+'”';$('doneMeta').textContent=grade+' · '+questions.length+' câu · Lưu trên trình duyệt này. Hãy xuất JSON để sao lưu.';
  step(2);clearSource();saved=id;
};
$('again').onclick=()=>{clearSource();sourceMode('file');step(0)};
$('toBank').onclick=()=>switchTab('exambank');
$('toPush').onclick=()=>{switchTab('exambank');openExamBankPreview(saved)};
window.editSavedExam=id=>{
  const item=loadExamBank().find(x=>x.id===id);if(!item?.questions?.length)return;
  if(quiz.length&&!confirm('Đóng bản nháp hiện tại để sửa đề đã lưu?'))return;
  clearSource();editId=id;quiz=item.questions.map(ExamReader.normal);$('scanTitle').value=item.title;$('scanGrade').value=item.grade;
  $('checkedExam').checked=false;$('scanFilter').value='all';report('',false,'reviewStatus');switchTab('scan');step(1);render();
};
})();
