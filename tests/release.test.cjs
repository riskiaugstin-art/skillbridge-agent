/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const {streamFor,notify}=require('../src/lib/live.ts');

test("Isolasi SSE, pemutusan koneksi dan batas per akun", async()=>{
  const controller = new AbortController();
  const streams = Array.from({length:5},()=>streamFor("a",controller.signal));
  assert.equal(streamFor("a",controller.signal).status,429);
  const reader=streams[0].body.getReader();
  const next=async()=>Buffer.from((await reader.read()).value).toString();
  assert.match(await next(),/ready/);
  notify("chat","b");
  notify("duel","a");
  assert.equal(await next(),"data: duel\n\n");
  controller.abort();
  assert.equal((await reader.read()).done,true);
  const nextStream=streamFor("a",new AbortController().signal);
  assert.equal(nextStream.status,200);
  await nextStream.body.cancel();
});

test("Mentor memakai konteks terbatas dengan bukti dari halaman asli",async()=>{
  const id=require.resolve("../src/lib/ai/multi-provider-analyzer.ts");
  let quote="Daun menyerap cahaya matahari.";
  let context;
  require.cache[id]={id,filename:id,loaded:true,exports:{
    runMultiProviderAnalysis:async input=>{
      context=JSON.parse(input.extractedText);
      return {rawText:JSON.stringify({reply:"Cahaya membantu proses fotosintesis.",quote})};
    }
  }};
  const {discuss,discussion}=require("../src/lib/study/discuss.ts");
  const points=[{page:2,text:"Tumbuhan berwarna hijau."},{page:3,text:quote}];
  const input={point:0,query:"Bagaimana dengan cahaya?",history:[{q:"Tumbuhan?",a:"Hijau."}]};
  assert.equal(discussion.safeParse({...input,history:Array(4).fill(input.history[0])}).success,false);
  const answer=await discuss("qa",points,input);
  assert.equal(answer.page,3);
  assert.equal(answer.generated,true);
  assert.deepEqual(context.history,input.history);
  quote="Halaman yang tidak ada";
  assert.equal((await discuss("qa",points,input)).generated,false);
});

test("OCR membaca gambar contoh dan menghasilkan aset halaman", async()=>{
  const {extractDocumentContent}=require("../src/lib/study/document-processor.ts");
  const image=await sharp(Buffer.from('<svg width="1100" height="200" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><text x="40" y="110" font-family="sans-serif" font-size="50" fill="black">Daun menyerap cahaya matahari.</text></svg>')).png().toBuffer();
  const result=await extractDocumentContent("contoh.png",image);
  assert.match(result.text,/cahaya matahari/i);
  assert.equal(result.images[0].pageNumber,1);
});
test("Analisis visual hanya menerima halaman terlampir dan penyedia visual", async()=>{
  const mockId=require.resolve("../src/lib/ai/multi-provider-analyzer.ts");
  const text="Grafik pertumbuhan tanaman selama satu minggu.";
  let provider="gemini", sent=[];
  const visualInsights=[1,2].map(pageNumber=>({pageNumber,visualType:"grafik",title:"Pertumbuhan",explanation:text}));
  require.cache[mockId]={id:mockId,filename:mockId,loaded:true,exports:{
    runMultiProviderAnalysis: async input=>{
      sent=input.inlineImages;
      return {provider,rawText:JSON.stringify({summary:text,visualInsights})};
    }
  }};
  const {analyzeStudyMaterial}=require("../src/lib/study/analysis-service.ts");
  const input={moduleName:"Biologi",fileName:"demo.pdf",extractedText:text};
  const plain=await analyzeStudyMaterial(input);
  assert.deepEqual(sent,[]);
  assert.deepEqual(plain.analysis.visualInsights,[]);
  input.images=[{pageNumber:1,mimeType:"image/png",base64:"demo"}];
  const rich=await analyzeStudyMaterial(input);
  assert.equal(sent.length,1);
  assert.deepEqual(rich.analysis.visualInsights.map(i=>i.pageNumber),[1]);
  provider="groq";
  assert.deepEqual((await analyzeStudyMaterial(input)).analysis.visualInsights,[]);
});

test("Sumber acara tidak membawa isi pesan atau identitas pengguna",async()=>{
  const ctrl=new AbortController();
  const stream=streamFor("demo",ctrl.signal);
  try{
    assert.match(stream.headers.get("Cache-Control"),/no-store/);
    const reader=stream.body.getReader();
    await reader.read();
    notify("chat","demo");
    assert.equal(Buffer.from((await reader.read()).value).toString(),"data: chat\n\n");
  }finally{ctrl.abort()}
});
