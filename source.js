// Offline import. Only the text and math layer is read. Macros are never executed.
const ExamSource=(()=>{
 const node=(n,k)=>[...n.children].find(c=>c.localName===k);
 const attr=n=>n?.getAttribute('m:val')??n?.getAttribute('w:val')??n?.getAttribute('val');
 const symbols={'α':'alpha','β':'beta','γ':'gamma','δ':'delta','λ':'lambda','μ':'mu','µ':'mu','ν':'nu','ρ':'rho','σ':'sigma','ω':'omega','π':'pi','φ':'varphi','ϕ':'phi','ε':'varepsilon','τ':'tau','θ':'theta','η':'eta','κ':'kappa','Δ':'Delta','Ω':'Omega','Φ':'Phi','Σ':'Sigma','∞':'infty','±':'pm','∓':'mp','×':'times','÷':'div','⋅':'cdot','·':'cdot','≤':'leq','≥':'geq','≈':'approx','≠':'ne','→':'to','∝':'propto','∑':'sum','∫':'int','∂':'partial','∇':'nabla','∠':'angle','⊥':'perp','∥':'parallel'};
 const sup='⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁿ',sub='₀₁₂₃₄₅₆₇₈₉₊₋₍₎';
 function symbolsToTex(s){
   return s.replace(/[−–]/g,'-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁿ]+/g,v=>'^{'+[...v].map(c=>'0123456789+-()n'[sup.indexOf(c)]).join('')+'}')
    .replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₍₎]+/g,v=>'_{'+[...v].map(c=>'0123456789+-()'[sub.indexOf(c)]).join('')+'}')
    .replace(/√\s*(\([^()]+\)|[\dA-Za-z]+)/g,(_,x)=>'\\sqrt{'+x.replace(/[()]/g,'')+'}')
    .replace(/°/g,'^{\\circ}').replace(/./gu,c=>symbols[c]?'\\'+symbols[c]+' ':c)
    .replace(/(?<![\\a-zA-Z])(sin|cos|tan|cot|log|ln)(?![a-zA-Z])/g,'\\$1 ').trim();
 }
 function office(n){
   if(!n)return '';
   const key=n.localName,m=k=>office(node(n,k)),p=k=>node(node(n,key+'Pr')||n,k),children=()=>[...n.children].map(office).join('');
   if(/Pr$/.test(key))return '';
   switch(key){
    case 't': return symbolsToTex(n.textContent.replace(/[{}%&#$]/g,'\\$&').replace(/[\u2061\u2062]/g,'')).replace(/√$/,'\\surd ').replace(/(\\[A-Za-z]+)$/,'$1 ');
    case 'f':return '\\frac{'+m('num')+'}{'+m('den')+'}';
    case 'rad':return '\\sqrt'+(m('deg')?'['+m('deg')+']':'')+'{'+m('e')+'}';
    case 'sSub':case 'sSup':case 'sSubSup':case 'sPre':
      return '{'+m('e')+'}'+(m('sub')?'_{'+m('sub')+'}':'')+(m('sup')?'^{'+m('sup')+'}':'');
    case 'd':{
      const delim=(x,f)=>x===''?'.':x==='{'||x==='}'?'\\'+x:x??f;
      return '\\left'+delim(attr(p('begChr')),'(')+[...n.children].filter(c=>c.localName==='e').map(office).join(',')+'\\right'+delim(attr(p('endChr')),')');
    }
    case 'acc':case 'bar':{
      const cmd=({'⃗':'vec','→':'vec','̂':'hat','̃':'tilde','̇':'dot','̈':'ddot','̅':'overline'})[attr(p('chr'))]||(key==='bar'?'overline':'hat');
      return '\\'+cmd+'{'+m('e')+'}';
    }
    case 'nary':return symbolsToTex(attr(p('chr'))||'∫')+(m('sub')?'_{'+m('sub')+'}':'')+(m('sup')?'^{'+m('sup')+'}':'')+' '+m('e');
    case 'limLow':case 'limUpp':return m('e')+(key==='limLow'?'_':'^')+'{'+m('lim')+'}';
    case 'm':case 'eqArr':return '\\begin{matrix}'+[...n.children].filter(c=>['mr','e'].includes(c.localName)).map(office).join('\\\\')+'\\end{matrix}';
    case 'mr':return [...n.children].filter(c=>c.localName==='e').map(office).join('&');
    default:return children();
   }
 }
 async function docx(file){
    const zip=await JSZip.loadAsync(await file.arrayBuffer()),doc=zip.file('word/document.xml');
    if(!doc||doc._data.uncompressedSize>10000000)throw Error('DOCX không hợp lệ hoặc quá dài.');
    const xml=new DOMParser().parseFromString(await doc.async('string'),'application/xml');
    if(xml.querySelector('parsererror'))throw Error('Không mở được tài liệu Word.');
    const tags=(n,k)=>Array.from(n.getElementsByTagNameNS('*',k));
    function extract(n){
      const children=()=>Array.from(n.children,extract).join('');
      switch(n.localName){
        case 'oMath':return (n.previousElementSibling?.localName==='oMath'?' ':'')+'$'+office(n).trim()+'$';
        case 't':return n.textContent;
        case 'del':case 'rPr':case 'instrText':return '';
        case 'drawing':case 'pict':case 'object':return ' [HÌNH] ';
        case 'tab':return '\t';
        case 'br':return '\n';
        case 'tr':return Array.from(n.children).filter(c=>c.localName==='tc').map(c=>extract(c).trim()).join('\t')+'\n';
        case 'r':{
          let s=children();
          if(/^\s*[A-F](?:[.)]|$)/.test(s)&&tags(n,'u').some(u=>attr(u)!=='none'))s='*'+s;
          const pos=attr(tags(n,'vertAlign')[0]);
          return pos==='superscript'?'^{'+s+'}':pos==='subscript'?'_{'+s+'}':s;
        }
      }
      return children()+(n.localName==='p'?'\n':'');
    }
    const text=extract(xml.documentElement);
    return {text,note:/\[HÌNH\]/.test(text)?'Word có hình hoặc đối tượng nhúng. Đính kèm ảnh ở bước rà soát.':'Kiểm tra công thức và số câu tự động của Word.'};
 }
 function lines(items){
   const rows=[];let line,prev;
   for(let i=0;i<items.length;i++){
     const item=items[i];
     if(!item.str)continue;
     const [a,b,,,x,y]=item.transform,h=Math.hypot(a,b)||item.height||10;
     const dx=x-(prev?.right||0),dy=y-(line?.y||0);
     // Adjacent PDF spans stacked around the baseline with overlapping centres.
     const next=items[i+1];
     if(line&&next?.str&&dy>line.h*.2&&dy<line.h*.98&&h<=line.h*1.01&&next.height<=line.h*1.01
        &&next.transform[5]<line.y-line.h*.1&&next.transform[5]>line.y-line.h*.88
        &&Math.abs(x+item.width/2-next.transform[4]-next.width/2)<Math.max(item.width,next.width)*.38
        &&[item.str,next.str].every(v=>/^[\da-zA-Zα-ωΑ-Ω+−.,\-]{1,20}$/.test(v))){
       line.str+='$\\frac{'+symbolsToTex(item.str)+'}{'+symbolsToTex(next.str)+'}$';
       prev={right:Math.max(x+item.width,next.transform[4]+next.width)};i++;continue;
     }
     const raised=line&&h<line.h*.91&&Math.abs(dy)>line.h*.13&&Math.abs(dy)<line.h*.78&&dx>-h&&dx<line.h*.8&&/^[\d+−\-a-z]{1,5}$/i.test(item.str.trim());
     if(raised){line.str+=(dy>0?'^':'_')+'{'+item.str.trim()+'}'}
     else if(!line||Math.abs(dy)>Math.max(3,line.h*.43)||dx<-2*h){
       line={y,h,str:item.str};rows.push(line);
     }else line.str+=(dx>h*.11?' ':'')+item.str;
     prev={right:x+item.width};
   }
   return rows.map(l=>l.str).join('\n');
 }
 async function pdf(file,report,signal){
   const lib=await import('./pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',document.baseURI).href;
   const pdf=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
   try{
    const count=pdf.numPages;
    if(count>80)throw Error('Tối đa 80 trang mỗi lần. Hãy chia nhỏ đề.');
    async function page(n,max=1600){
      const p=await pdf.getPage(n),v=p.getViewport({scale:1});
      const vp=p.getViewport({scale:max/Math.max(v.width,v.height)}), c=document.createElement('canvas');
      c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
      await p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      return c;
    }
    const pages=[],empty=[];
    for(let n=1;n<=count;n++){
      signal?.throwIfAborted();report('Đang chuyển trang '+n+' / '+count);
      const p=await pdf.getPage(n),t=await p.getTextContent();
      const height=p.view[3]-p.view[1];const s=lines(t.items.filter(x=>!(/^\s*(?:trang\s*)?\d+(?:\s*\/\s*\d+)?\s*$/i.test(x.str)&&x.transform[5]<height*.05)));pages.push(s);if(!s.trim())empty.push(n);
      p.cleanup();
    }
    return {count,page,dispose:()=>pdf.destroy(),text:pages.join('\n'),note:'Đối chiếu phân số, chỉ số và hình với PDF.'+(empty.length?' Trang không có chữ: '+empty.join(', '):'')};
   }catch(e){await pdf.destroy();throw e}
 }
 async function read(file,report,signal){
    if(!file||file.size>20*1024*1024)throw Error('Chọn một tệp tối đa 20 MB.');
    const ext=file.name.split('.').pop().toLowerCase();
    if(ext==='txt'||ext==='tex')return {text:await file.text(),isTex:ext==='tex'};
    if(ext==='docx')return docx(file);
    if(ext==='pdf')return pdf(file,report,signal);
    throw Error('Chọn PDF có chữ, DOCX, TXT hoặc TEX. Hãy lưu tệp .doc cũ thành .docx.');
 }
 async function image(file){
   const b=await createImageBitmap(file);
   try{const c=document.createElement('canvas'),scale=Math.min(1,740/Math.max(b.width,b.height));c.width=b.width*scale;c.height=b.height*scale;
    c.getContext('2d').drawImage(b,0,0,c.width,c.height);return c}finally{b.close()}
 }
 return {read,image,figure:c=>c.toDataURL('image/webp',.8),symbolsToTex,lines};
})();
