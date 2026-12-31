import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const enc=new TextEncoder();
function hex(b:ArrayBuffer){return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0}
async function valid(raw:string,header:string,secret:string){
 const parts=header.split(",").map(x=>x.split("=")); const ts=parts.find(x=>x[0]==="t")?.[1]; const sigs=parts.filter(x=>x[0]==="v1").map(x=>x[1]);
 if(!ts||!/^\d+$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>300)return false;
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=hex(await crypto.subtle.sign("HMAC",key,enc.encode(ts+"."+raw)));
 return sigs.some(x=>safeEqual(x,digest));
}
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return new Response("POST required",{status:405});
 const secret=Deno.env.get("STRIPE_WEBHOOK_SECRET"), stripe=Deno.env.get("STRIPE_SECRET_KEY"), supa=Deno.env.get("SUPABASE_URL"), service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const proPrice=Deno.env.get("STRIPE_PRICE_PRO"), powerPrice=Deno.env.get("STRIPE_PRICE_POWER");
 if(!secret||!stripe||!supa||!service||!proPrice||!powerPrice)return new Response("Webhook not configured",{status:503});
 const declaredLength=Number(req.headers.get("content-length")??"0"); if(declaredLength>1048576)return new Response("Request too large",{status:413});
 const raw=await req.text(); if(new TextEncoder().encode(raw).length>1048576)return new Response("Request too large",{status:413});
 const sig=req.headers.get("stripe-signature")??"";
 if(!await valid(raw,sig,secret))return new Response("Invalid signature",{status:400});
 let event:any; try{event=JSON.parse(raw)}catch{return new Response("Invalid event JSON",{status:400})}
 if(!event?.id||!event?.type||!event?.data?.object)return new Response("Malformed event",{status:400});
 if(!["checkout.session.completed","customer.subscription.updated","customer.subscription.deleted"].includes(event.type))return new Response("Ignored",{status:200});
 const obj=event.data.object;
 let userId=obj.metadata?.user_id??obj.client_reference_id??null;
 let customer=obj.customer??null, subscription=obj.id??null, price=obj.items?.data?.[0]?.price?.id??null, status=obj.status??"inactive", period=obj.current_period_end?new Date(obj.current_period_end*1000).toISOString():null;
 if(event.type==="checkout.session.completed"){
   subscription=obj.subscription??null; customer=obj.customer??null;
   if(!subscription)return new Response("Subscription missing from checkout event",{status:400});
   const sr=await fetch("https://api.stripe.com/v1/subscriptions/"+encodeURIComponent(subscription),{headers:{Authorization:"Bearer "+stripe}});
   const sub=await sr.json().catch(()=>({}));
   if(!sr.ok)return new Response("Could not verify Stripe subscription",{status:502});
   userId=sub.metadata?.user_id??userId; price=sub.items?.data?.[0]?.price?.id??null; status=sub.status??"inactive"; period=sub.current_period_end?new Date(sub.current_period_end*1000).toISOString():null;
 }
 const plan=price===proPrice?"pro":price===powerPrice?"power":null;
 if(!plan)return new Response("Unrecognized subscription price; entitlement not changed",{status:400});
 if(!userId)return new Response("Subscription is missing its account reference",{status:400});
 if(!["active","trialing","past_due","canceled","unpaid","incomplete","incomplete_expired","paused"].includes(status))return new Response("Unrecognized subscription status",{status:400});
 const rpc=await fetch(supa+"/rest/v1/rpc/sync_billing_from_stripe",{method:"POST",headers:{apikey:service,authorization:"Bearer "+service,"Content-Type":"application/json"},body:JSON.stringify({p_event_id:event.id,p_event_type:event.type,p_user_id:userId,p_customer_id:customer,p_subscription_id:subscription,p_price_id:price,p_plan:plan,p_status:status,p_period_end:period})});
 if(!rpc.ok)return new Response("Entitlement sync failed",{status:500});
 return new Response("ok",{status:200});
});