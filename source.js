// Source reader. Native text, DOCX XML, PDF text/visual pages and photographs.
const ExamSource=(()=>{
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c};
  function resize(src,max=1600,box=[0,0,1000,1000]){
    const [top,left,bottom,right]=box.map(x=>Math.min(1000,Math.max(0,x))/1000);
    const w=(right-left)*src.width,h=(bottom-top)*src.height;
    if(!(w>2&&h>2))throw Error('Vùng hình không hợp lệ.');
    const scale=Math.min(1,max/Math.max(w,h)),c=canvas(w*scale,h*scale);
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(src,left*src.width,top*src.height,w,h,0,0,c.width,c.height);
    return c;
  }
  async function image(file,max=1800){
    const bitmap=await createImageBitmap(file);
    try{return resize(bitmap,max)}finally{bitmap.close()}
  }
  async function docx(file){
    const zip=await JSZip.loadAsync(await file.arrayBuffer());
    const doc=zip.file('word/document.xml');
    if(!doc||doc._data.uncompressedSize>10000000)throw Error('DOCX không hợp lệ hoặc quá dài.');
    const xml=new DOMParser().parseFromString(await doc.async('string'),'application/xml');
    if(xml.querySelector('parsererror'))throw Error('Không mở được tài liệu Word.');
    const tags=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
    function extract(node){
      switch(node.localName){
        case 't': return node.textContent;
        case 'del':case 'rPr':case 'instrText':return '';
        case 'drawing':case 'pict':case 'object':return ' [HÌNH] ';
        case 'tab':return '\t';
        case 'br':return '\n';
        case 'f':return '('+tags(node,'num').map(extract).join('')+')/('+tags(node,'den').map(extract).join('')+')';
        case 'sup':return '^('+Array.from(node.children,extract).join('')+')';
        case 'sub':return '_('+Array.from(node.children,extract).join('')+')';
        case 'rad':return '√('+tags(node,'e').slice(0,1).map(extract).join('')+')';
        case 'tr':return Array.from(node.children).filter(c=>c.localName==='tc').map(c=>extract(c).trim()).join('\t')+'\n';
        case 'r':{
          let s=Array.from(node.children,extract).join('');
          if(/^\s*[A-F][.)]?\s*$/.test(s)&&tags(node,'u').some(u=>u.getAttribute('w:val')!=='none'))s='*'+s;
          const pos=tags(node,'vertAlign')[0]?.getAttribute('w:val');
          return pos==='superscript'?'^('+s+')':pos==='subscript'?'_('+s+')':s;
        }
      }
      return Array.from(node.children,extract).join('')+(node.localName==='p'?'\n':'');
    }
    const text=extract(xml.documentElement);
    return {text,note:/\[HÌNH\]/.test(text)?'Word chứa hình. Hãy xuất PDF để AI đọc hình hoặc chèn ảnh thủ công.':'Kiểm tra lại công thức và định dạng trong Word.'};
  }
  const blob64=f=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(f)});
  async function pdf(file,useAI,report){
    let lib;
    try{lib=await import('./pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',document.baseURI).href}
    catch{throw Error('Không mở được trình đọc PDF. Hãy chạy trang qua HTTPS hoặc localhost.')}
    const pdf=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
    const count=pdf.numPages;
    if(count>80){await pdf.destroy();throw Error('Tối đa 80 trang mỗi lần. Hãy chia nhỏ đề.')}
    async function page(n,max=1600){
      const p=await pdf.getPage(n),v=p.getViewport({scale:1});
      const vp=p.getViewport({scale:max/Math.max(v.width,v.height)}), c=canvas(vp.width,vp.height);
      await p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      return c;
    }
    const result={count,page,dispose:()=>pdf.destroy(),text:'',files:[]};
    if(useAI && file.size<=2900000)result.files.push({mimeType:'application/pdf',data:await blob64(file)});
    else for(let n=1;n<=count;n++){
      report('Đang đọc trang '+n+' / '+count);
      if(useAI){
        const c=await page(n,1500);
        result.files.push({mimeType:'image/jpeg',data:c.toDataURL('image/jpeg',.8).split(',')[1]});
        if(result.files.reduce((s,f)=>s+f.data.length,0)>4000000){await pdf.destroy();throw Error('PDF sau nén còn quá lớn. Hãy chia đề theo phần, kèm đáp án.')}
      }else{
        const p=await pdf.getPage(n),t=await p.getTextContent();
        let y=null,x=0;
        for(const item of t.items){
          if(!item.str)continue;
          const ny=item.transform[5],nx=item.transform[4];
          result.text+=(y===null||Math.abs(ny-y)>5?'\n':nx-x>1?' ':'')+item.str;
          y=ny;x=nx+item.width;
        }
        result.text+='\n';
      }
    }
    return result;
  }
  async function read(file,useAI,report){
    if(!file||file.size>20*1024*1024)throw Error('Chọn một tệp tối đa 20 MB.');
    const ext=file.name.split('.').pop().toLowerCase();
    if(ext==='txt')return {text:await file.text()};
    if(ext==='docx')return docx(file);
    if(ext==='pdf')return pdf(file,useAI,report);
    if(!['jpg','jpeg','png','webp'].includes(ext))throw Error('Hãy chọn PDF, DOCX, TXT hoặc ảnh.');
    if(!useAI)throw Error('Ảnh cần Gemini AI. Bạn cũng có thể dán văn bản đề để đọc trên máy.');
    const c=await image(file,2200);
    return {count:1,page:async()=>c,files:[{mimeType:'image/jpeg',data:c.toDataURL('image/jpeg',.9).split(',')[1]}]};
  }
  function figure(src,box){
    for(const size of [640,460,340]){
      const img=resize(src,size,box).toDataURL('image/webp',.79);
      if(img.length<=13000||size===340)return img;
    }
  }
  return {read,figure,image};
})();
