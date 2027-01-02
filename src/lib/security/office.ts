import { fromBufferPromise } from "yauzl";

export async function validOffice(data:Buffer,ext:string){
  const required=new Set(["[Content_Types].xml","_rels/.rels",ext===".docx"?"word/document.xml":"ppt/presentation.xml"]);
  const names=new Set<string>();
  const deadline=Date.now()+10000;
  try{
    const zip=await fromBufferPromise(data,{strictFileNames:true,validateEntrySizes:true});
    try{
      if(zip.entryCount>2048)return false;
      let total=0,actual=0;
      for await(const entry of zip.eachEntry()){
        const name=entry.fileName;
        if(Date.now()>deadline||names.has(name)||entry.isEncrypted()||
           /(?:vbaProject[.]bin|[.](?:exe|dll|js|vbs|cmd|bat))$/i.test(name))return false;
        names.add(name);
        total+=entry.uncompressedSize;
        if(total>64*1024*1024||entry.uncompressedSize>24*1024*1024)return false;
        if(name.endsWith("/"))continue;
        const stream=await zip.openReadStreamPromise(entry);
        let size=0;
        for await(const chunk of stream){
          actual+=chunk.length;
          size+=chunk.length;
          if(actual>64*1024*1024||Date.now()>deadline)return false;
        }
        if(size!==entry.uncompressedSize)return false;
        if(size)required.delete(name);
      }
      return required.size===0;
    }finally{zip.close()}
  }catch{return false}
}
