// Run with node scripts/export-reader.cjs <output.html>
const fs=require("node:fs");
const volumes=require("../src/lib/study/volumes.json");
const texts=require("../src/lib/study/workbooks.json");
const e=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const p=s=>s?"<p>"+e(s)+"</p>":"";
const h=s=>"<h3>"+e(s)+"</h3>";
const link=(id,title)=>'<a href="#'+id+'">'+e(title)+'</a>';
let out=`<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SUMUHUN · Perpustakaan</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:clamp(1rem,4vw,3rem);max-width:50rem;background:#fffcf5;color:#172e41;font:1.16rem/1.78 Georgia,serif;overflow-wrap:anywhere}
h1,h2,h3,h4,nav,a,dt,small,summary,table,header{font-family:system-ui,sans-serif;line-height:1.45}h1,h2,h3,dt,a{color:#00595a}h2{font-size:1.65em}h4{color:#034e94;margin-bottom:0}header{padding:1.6em;background:#005954;color:white;border-radius:1rem}header h1{color:white;margin:.2em 0}
nav{display:grid;gap:.6rem;margin:1em 0}a{font-weight:700;text-underline-offset:4px}nav a{display:block;text-decoration:none;padding:.9em;background:white;border:1px solid #accdc8;border-radius:.6rem}
nav a:hover{background:#fff1b6}article,section{margin:4rem 0;border-top:4px solid #007571;break-before:page}aside,details,footer{padding:1em;background:#e0f3ec;border-radius:12px;margin:1.2em 0}aside{background:#fff0bd}summary{cursor:pointer;font-weight:700}dt{font-weight:700}dd{margin:0 0 .7rem}blockquote{padding-left:1em;border-left:4px solid #e6af27;margin:.5em 0}
div{overflow:auto}table{width:100%;border-collapse:collapse;font-size:.9em}td,th{border:1px solid #aac9c6;padding:.55em;text-align:left;vertical-align:top;min-width:5em;overflow-wrap:normal}th{background:#075a57;color:white}
@media print{nav,a{display:none}article,section{margin:0}table,aside{break-inside:avoid}}
</style>
<header id="rak"><small>SUMUHUN · EDISI RINTISAN</small><h1>Perpustakaan</h1>2 buku Matematika dan 9 buku pengayaan tematik · 5 bab per buku</header>`;
out+='<nav>'+volumes.map(v=>link(v.id,v.subject+' · '+v.title)).join('')+'</nav>';
for(const v of volumes){
 out+='<section id="'+v.id+'">'+link('rak','↑ Semua buku')+'<h1>'+e(v.title)+'</h1><small>'+e(v.label)+'</small>'+p(v.intro)+'<nav>'+v.chapters.map((c,i)=>link(c.keys[0],(i+1)+' · '+c.title)).join('')+'</nav></section>';
 for(const [i,c] of v.chapters.entries()){
  out+='<article id="'+c.keys[0]+'">'+link(v.id,v.subject+' · Daftar isi')+'<h2>Bab '+(i+1)+' · '+e(c.title)+'</h2><strong>'+e(c.goal)+'</strong>'+p(c.lead)+h(c.h1)+p(c.body);
  let recap='';
  for(const k of c.keys){
   const t=texts.find(b=>b.id===k);
   out+=h(t.title)+p(t.lead);
   for(const [term,m,x] of t.points){
    out+='<h4><bdi>'+e(term)+'</bdi></h4>'+p(m)+'<blockquote>Contoh · '+e(x)+'</blockquote>';
    recap+='<li><bdi><b>'+e(term)+'</b></bdi> · '+e(m)+'</li>';
   }
   out+=p(t.depth)+'<aside>'+e(t.pitfall)+'</aside><details><summary>Kamus istilah</summary><dl>'+[...t.points,...t.glossary].map(([t,m])=>'<dt><bdi>'+e(t)+'</bdi></dt><dd>'+e(m)+'</dd>').join('')+'</dl></details>';
  }
  out+=h(c.h2)+p(c.detail)+h(c.caption)+'<div><table>'+c.table.map((r,j)=>'<tr>'+r.map(t=>j?'<td><bdi>'+e(t)+'</bdi></td>':'<th>'+e(t)+'</th>').join('')+'</tr>').join('')+'</table></div>'+p(c.interpretation)+h('Contoh penerapan')+p(c.caseStudy)+'<footer>'+h('Rangkuman')+p(c.summary)+'<ul>'+recap+'</ul></footer>'+link(v.id,'↑ Daftar isi')+' · '+link('rak','Semua buku')+'</article>';
 }
}
fs.writeFileSync(process.argv[2],out+'</html>');

