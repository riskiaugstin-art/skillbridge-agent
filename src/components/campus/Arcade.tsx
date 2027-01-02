import {useState} from "react";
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
 return <div className="stack configGroup"><h3>Pilih arena</h3><div className="duelModes">{games.map(({name,icon:Icon},i)=><button key={name} className={battle.arena===i?"yellow":""} aria-pressed={battle.arena===i} onClick={()=>setBattle({...battle,arena:i})}><Icon size={21}/>{name}</button>)}</div><small>{games[battle.arena].rule} Kamu di sisi biru.</small></div>
}
export function Arcade({mine,rival,max,action,preview=false}:{mine:number;rival:number;max:number;action?:Action;preview?:boolean}){
 const {battle}=useApp();
 const [trial,tryMove]=useState<Action>();
 const move=preview?trial:action;
 const race=battle.arena===1;
 const scores=preview?[trial?.side==="blue"?1:0,trial?.side==="red"?1:0]:[mine,rival];
 const reacting=(i:number)=>move?.side===(i?"red":"blue");
 const color=["#258cff","#ff535c"];
 return <>
 {!battle.arena?<Ring action={move}/>:<svg viewBox="0 0 600 320" className={"playField "+(race?"orbit":"valley")} role="img" aria-label={games[battle.arena].name+" · Kamu "+scores[0]+" · Lawan "+scores[1]}>
 {race?<><circle cx="138" cy="32" r="53" fill="#775cca"/><ellipse cx="138" cy="32" rx="86" ry="16" stroke="#d898f5" strokeWidth="7" fill="none" transform="rotate(-14 138 32)"/>
 <circle cx="454" cy="339" r="91" fill="#218fbd"/>
 {Array.from({length:38},(_,i)=><circle key={i} className="starFly" cx={i*97%600} cy={i*i*17%320} r={1+i%3} fill="#fff" style={{animationDelay:-i*.47+"s"}}/>)}
 {scores.map((n,i)=><g key={i} transform={"translate(0 "+(91+i*138)+")"}>
 <rect x="12" y="-58" width="576" height="116" rx="18" fill="#09124299" stroke="#b9f9ff88" strokeWidth="2"/>
 <path d="M58 0H543" stroke="#fff6" strokeDasharray="7 12" strokeWidth="3"/>
 {Array.from({length:max+1},(_,j)=><circle key={j} cx={67+j*460/max} r="6" fill={j<=n?"#ffe04a":"#7189b8"}/>)}
 {Array.from({length:8},(_,j)=><path key={j} fill="white" d={"M"+(550+j%2*12)+" "+(j*12-48)+"h12v12h-12Z"}/>)}
 <g className="shipPosition" style={{transform:"translateX("+(67+n*460/max)+"px)"}}>
 <g key={reacting(i)?move?.start:0} className={reacting(i)?move?.correct?"burn":"wobble":""}>
 <g className="hoverShip" stroke="#101c39" strokeWidth="4" strokeLinejoin="round">
 <path className="jetFire" d="M-22-11 Q-60-10-58 0 Q-55 10-22 11Z" fill="#ff9128"/><path d="M-25-6L-46 0L-25 6" stroke="#ffed65" fill="#ffed65"/>
 <path d="M-24 0L-35-34Q-7-34 9 0Q-7 34-35 34Z" fill={color[i]}/>
 <path d="M-28-15Q14-28 43 0Q14 28-28 15Z" fill="#fff9e7"/><path d="M21-14L43 0L21 14Z" fill={color[i]}/><circle cx="-3" r="11" fill={color[i]}/><circle cx="-6" cy="-3" r="3" stroke="none" fill="white"/>
 </g></g></g></g>)}</>:<>
 <circle cx="490" cy="58" r="38" fill="#fff39d"/>
 <path fill="#fff" d="M0 82Q36 21 70 60Q103 54 115 82Z M320 64Q351 30 375 51Q406 22 429 64Z"/>
 <path d="M0 186L125 75L232 170L346 95L519 186L600 99V235H0Z" fill="#57b8ac"/>
 <path d="M0 166Q136 130 282 198Q457 128 600 166V320H0Z" fill="#68c472"/>
 <path d="M0 233H600V300H0Z" fill="#efbc70"/><path d="M300 105V304" stroke="#fff" strokeWidth="6" strokeDasharray="12 8"/>
 <g className="tugTeam" style={{transform:"translateX("+((scores[1]-scores[0])*126/max)+"px)"}}>
 <path d="M90 184H510" stroke="#482913" strokeWidth="14"/><path d="M90 184H510" stroke="#f3bb64" strokeWidth="8" strokeDasharray="6 4"/>
 <g key={move?.start} className={move?.correct?"flagSnap":""}><path d="M300 184V89L357 108L300 133" fill="#ffda39" stroke="#142343" strokeLinejoin="round" strokeWidth="6"/></g>
 {color.map((c,i)=><g key={i} transform={"translate("+(i?475:125)+" 192) scale("+(i?-1:1)+" 1)"}>
 <ellipse cy="63" rx="68" ry="10" fill="#663e3144"/>
 <g stroke="#132343" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
 <path d="M-43 52L-14 20H15L45 52" fill="none" strokeWidth="16"/><path d="M-53 54H-32M37 54H58" strokeWidth="18"/>
 <g key={reacting(i)?move?.start:0} className={reacting(i)?move?.correct?"heave":"wobble":"brace"}>
 <rect x="-58" y="-91" width="102" height="118" rx="22" fill={c}/><path d="M-48-76H32" stroke="white"/><path d="M-25-50v10M18-50v10M-12-28Q-3-17 6-28" fill="none"/>
 <path d="M-28-9L-7 4L38-8" fill="none" strokeWidth="15"/>
 <circle cx="39" cy="-8" r="13" fill="#fffcf0"/><circle cx="64" cy="-8" r="12" fill="#fffcf0"/>
 </g></g></g>)}</g></>}
 </svg>}
 {preview&&<button type="button" className="arenaTrial" onClick={()=>tryMove({side:trial?.side==="blue"?"red":"blue",correct:true,hand:0,start:performance.now()})}>Coba gerakan</button>}
 </>
}
