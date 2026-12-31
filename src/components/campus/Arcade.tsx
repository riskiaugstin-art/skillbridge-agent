import {Ring} from "./ring";
import type {Action} from "./boxing";
import {useApp} from "./model";
import {Swords,Rocket,Flag} from "lucide-react";
const games=[
 {name:"Tinju",icon:Swords,rule:"Jawaban tepat menghasilkan pukulan ke lawan."},
 {name:"Roket",icon:Rocket,rule:"Setiap jawaban tepat melesatkan roket satu petak. Terjauh menang."},
 {name:"Tarik tambang",icon:Flag,rule:"Jawaban tepat menarik bendera ke sisimu. Rebut keunggulan hingga akhir."}
];
export function PickArena(){
 const {battle,setBattle}=useApp();
 return <div className="paper stack"><h3>Pilih arena</h3><div className="duelModes">{games.map(({name,icon:Icon},i)=><button key={name} className={battle.arena===i?"yellow":""} aria-pressed={battle.arena===i} onClick={()=>setBattle({...battle,arena:i})}><Icon size={21}/>{name}</button>)}</div><p>{games[battle.arena].rule} Kamu di sisi biru. Setiap pemain bebas memilih tampilan arena.</p></div>
}
export function Arcade({mine,rival,max,action}:{mine:number;rival:number;max:number;action?:Action}){
 const {battle}=useApp();
 if(!battle.arena)return <Ring action={action}/>;
 const race=battle.arena===1;
 return <div className={"miniField "+(race?"race":"rope")} role="img" aria-label={games[battle.arena].name+" · Kamu "+mine+" · Lawan "+rival}>
 {race?<>{[mine,rival].map((n,i)=><div className="flight" key={i} style={{backgroundSize:(100/max)+"% 100%"}}><span style={{left:(n/max*86)+"%"}}><Rocket fill={i?"#ff6668":"#4cafff"} size={34}/></span><Flag size={22}/></div>)}</>:
 <><div className="ropeMid"/><div className="tug" style={{left:50+(rival-mine)*34/max+"%"}}><img src="/teman0.svg" alt=""/><Flag size={32} fill="#ffcf28"/><img src="/teman2.svg" alt=""/></div></>}
 </div>
}