import {audit,consume} from "./state";

export function reserveAI(actor:string){
  if(!actor||actor.startsWith("guest_")||process.env.ALLOW_PAID_AI!=="true")return false;
  const max=Number(process.env.AI_DAILY_CALLS);
  if(!Number.isSafeInteger(max)||max<1||max>10000)return false;
  const now=Date.now(), day=Math.floor(now/86400000);
  const window=(day+1)*86400000-now;
  if(consume("ai:user:"+actor,20,window,now).allowed&&consume("ai:global",max,window,now).allowed)return true;
  audit("ai_limit",actor);
  return false;
}
