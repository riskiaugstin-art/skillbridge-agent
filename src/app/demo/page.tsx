"use client";
import {useEffect,useState} from "react";

export default function GuestEntry(){
  const [error,warn]=useState("");
  useEffect(()=>{
    let active=true;
    fetch("/api/campus?guest=1",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"})
      .then(async r=>{
        if(!r.ok)throw Error((await r.json()).error||"Coba lagi.");
        if(active)location.replace("/dashboard#profil");
      }).catch(e=>{if(active)warn(e.message)});
    return ()=>{active=false};
  },[]);
  return <main role="status" style={{minHeight:"100dvh",display:"grid",placeContent:"center",textAlign:"center",gap:16,background:"#fff4ef url(/angkasa.svg)",color:"#092452"}}>
    <img width={96} height={96} src="/maskot.svg" alt="" style={{margin:"auto"}}/>
    {error?<><strong>{error}</strong><a href="/demo">Coba lagi</a><a href="/auth">Masuk ke akun</a></>:<strong>Menyiapkan ruang belajarmu…</strong>}
  </main>
}