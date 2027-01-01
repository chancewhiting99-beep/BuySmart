import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const APP_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://buy-smart-s6np.onrender.com";
const headers = { "Content-Type":"application/json", "Access-Control-Allow-Origin":APP_ORIGIN, "Access-Control-Allow-Headers":"authorization, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS", "Vary":"Origin", "Cache-Control":"no-store" };
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers});
  if (req.method !== "POST") return json({error:"POST required"},405);
  const origin=req.headers.get("origin");
  if(origin && origin!==APP_ORIGIN) return json({error:"Origin not allowed"},403);

  const supa=Deno.env.get("SUPABASE_URL");
  const anon=Deno.env.get("SUPABASE_ANON_KEY");
  const secret=Deno.env.get("STRIPE_SECRET_KEY");
  const priceId=Deno.env.get("STRIPE_PRICE_PRO");
  if(!supa||!anon||!secret||!priceId) return json({error:"Test billing is not configured. No payment has been created."},503);
  if(!secret.startsWith("sk_test_")) return json({error:"Live billing is disabled. Configure a Stripe test-mode secret key first."},503);

  const priceResponse=await fetch("https://api.stripe.com/v1/prices/"+encodeURIComponent(priceId),{headers:{Authorization:"Bearer "+secret}});
  const price=await priceResponse.json().catch(()=>({}));
  if(!priceResponse.ok) return json({error:"The configured test price could not be verified."},503);
  if(price.livemode!==false || price.active!==true || price.currency!=="usd" || price.unit_amount!==1900 || price.recurring?.interval!=="month") {
    return json({error:"The configured Stripe price must be an active $19.00 USD monthly test-mode price. No checkout was created."},503);
  }

  const auth=req.headers.get("authorization")??"";
  if(!auth.startsWith("Bearer ")) return json({error:"Sign-in required"},401);
  const ur=await fetch(supa+"/auth/v1/user",{headers:{apikey:anon,authorization:auth}});
  if(!ur.ok) return json({error:"Invalid or expired session"},401);
  const user=await ur.json();

  const declaredLength=Number(req.headers.get("content-length")??"0");
  if(declaredLength>4096)return json({error:"Request too large"},413);
  const raw=await req.text();
  if(new TextEncoder().encode(raw).length>4096)return json({error:"Request too large"},413);
  let body:any;
  try{body=JSON.parse(raw)}catch{return json({error:"Invalid JSON"},400)}
  if(body.plan!=="pro") return json({error:"Choose pro"},400);

  const form=new URLSearchParams();
  form.set("mode","subscription");
  form.set("line_items[0][price]",priceId);
  form.set("line_items[0][quantity]","1");
  form.set("success_url",APP_ORIGIN+"/?billing=success&session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url",APP_ORIGIN+"/?billing=cancelled");
  if(user.email) form.set("customer_email",user.email);
  form.set("client_reference_id",user.id);
  form.set("metadata[user_id]",user.id);
  form.set("metadata[plan]","pro");
  form.set("subscription_data[metadata][user_id]",user.id);
  form.set("subscription_data[metadata][plan]","pro");

  const sr=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:{Authorization:"Bearer "+secret,"Content-Type":"application/x-www-form-urlencoded"},body:form});
  const session=await sr.json().catch(()=>({}));
  if(!sr.ok||!session.url) return json({error:"Stripe could not create a test checkout session."},502);
  return json({checkout_url:session.url,session_id:session.id});
});
