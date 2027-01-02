import { createSupabaseFetch } from "./supabase-fetch.js";
import { validateEmail, validateNewPassword } from "./auth-validation.js";
import { RESET_ROUTE, RESET_INVALID_MESSAGE, createResetRequester, parseRecoveryCallback, prepareRecoveryCallback, resolveRecovery, saveNewPassword, rememberRecovery, savedRecoveryUser } from "./password-reset.js";
import { validateCredentials, friendlyAuthError, MIN_PASSWORD_LENGTH } from "./auth-validation.js";
import { classifyHash, waitForPaidEntitlement } from "./app-routes.js";
import { createClient } from "@supabase/supabase-js";
import { compareMarketplaceScenarios } from "./marketplace-comparison.js";
import { classifyComparableEvidence, summarizeComparableEvidence } from "./evidence-quality.js";
import { evaluateSourcingDecision } from "./sourcing-decision.js";
import { calculateDealRiskScore } from "./deal-risk-score.js";
import { calculatePurchaseCeiling } from "./purchase-ceiling.js";
import { summarizeDealLearning } from "./deal-learning.js";
import { scoreComparableConfidence } from "./comparable-intelligence.js";
import { wageBenchmarks } from "./agent-economic-value.js";
import { mountGrowthStudio } from "./growth-studio-ui.js";
import { mountCrm } from "./crm.js";
import { normalizeTab, hasPaidPlan } from "./inventory-research.js";
// Owner must set these before enabling direct contact routes.
const PUBLIC_CONTACT_EMAIL = "";
const PUBLIC_CONTACT_PHONE = "";
const URL=import.meta.env.VITE_SUPABASE_URL, KEY=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY;
const initialRecovery=prepareRecoveryCallback(window);
let recovery=initialRecovery?{status:"checking",userId:null}:null;
let recoveryViewsReady=false;
let recoveryCompleting=false;
const db=createClient(URL,KEY,{global:{fetch:createSupabaseFetch(URL)},auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const app=document.querySelector("#app");
const resetRequester=createResetRequester(db.auth);
db.auth.onAuthStateChange((event,session)=>{
if(event==="PASSWORD_RECOVERY"&&session?.user&&!recovery&&!recoveryCompleting&&currentRoute()!=="/forgot-password"){
recovery={status:"ready",userId:session.user.id};rememberRecovery(session.user.id);
if(recoveryViewsReady)queueMicrotask(()=>resetPasswordView());
}
});
let inventory=[],tab="growth",lastCalc=null;
const money=n=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(n)||0);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=id=>Number(document.getElementById(id)?.value||0);
function notice(msg,type=""){const el=document.querySelector("#notice");if(el){el.textContent=msg;el.className="notice "+type;el.classList.remove("hidden")}}
function currentRoute(){return classifyHash(location.hash).route}
function currentHashKind(){return classifyHash(location.hash).kind}
function setRoute(path,replace=false){const url=`${location.pathname}${location.search}#${path}`;if(replace)history.replaceState(null,"",url);else location.hash=path}
function signedOutView(msg=""){if(recoveryNavigation())return;const kind=currentHashKind(),route=currentRoute();if(kind==="unknown"){notFoundView();return}if(route==="/login"){authView(msg);return}if(route==="/app"){authView("Sign in to open your workspace.");return}publicView();scrollToSection()}
function scrollToSection(){const info=classifyHash(location.hash);if(info.kind!=="section")return;const el=document.getElementById(info.section);if(el)el.scrollIntoView()}
function notFoundView(){app.innerHTML=`<div class="shell"><div class="auth card"><div class="brand"><div class="mark">B</div><div><h1>BUY SMART</h1><p>Ecommerce marketing workspace.</p></div></div><h2>Page not found</h2><p class="muted">There is no BUY SMART page at <code>${esc(location.hash)}</code>.</p><div class="actions"><button id="not-found-home" class="primary">Go to BUY SMART home</button><button id="not-found-signin" class="ghost">Sign in</button></div></div></div>`;document.querySelector("#not-found-home").onclick=()=>{setRoute("/",true);publicView()};document.querySelector("#not-found-signin").onclick=()=>authView()}
function publicView(){
if(currentRoute()!=="/"||currentHashKind()==="unknown")setRoute("/",true);
app.innerHTML=`<main class="shell marketing marketing-new">
<header class="top public-top"><a class="brand brand-home" href="/" aria-label="BUY SMART home"><div class="mark">B</div><div><div class="brand-name">BUY SMART</div><p>Campaigns connected to contribution.</p></div></a><nav aria-label="Main navigation"><a href="#value">What you get</a><a href="#workflow">How it works</a><a href="#faq">Questions</a><a href="/pricing.html">Pricing</a><a href="#contact">Contact</a></nav><button id="public-signin" class="ghost">Sign in</button></header>
<section class="marketing-hero hero"><div class="hero-copy"><div class="eyebrow">ECOMMERCE MARKETING WORKSPACE</div><h1>Launch a clearer campaign. <span>Know what to improve next.</span></h1><p>BUY SMART helps independent online sellers plan offers, organize marketing work and measure contribution. The free workspace includes offer planning, contribution checks and a manual scorecard. Pro is $19/month and unlocks complete buyer-focused campaign-kit generation, reusable campaign drafts and exports.</p><div class="actions"><button id="public-start" class="primary">Start your free workspace</button><a class="button-link" href="#offer">See exactly what you get</a></div><p class="small muted">Free planning workspace · No payment method · You review everything before use</p></div>
<div class="quick-check card"><div class="eyebrow">ONE CONNECTED GROWTH WORKFLOW</div><div class="workflow-visual" role="img" aria-label="Offer, campaign assets, customer follow-up and contribution review"><div class="workflow-node"><span>01</span><b>Offer</b><small>Clear buyer value</small></div><div class="workflow-arrow">↓</div><div class="workflow-node"><span>02</span><b>Campaign</b><small>Reusable assets</small></div><div class="workflow-arrow">↓</div><div class="workflow-node"><span>03</span><b>Follow-up</b><small>Planned next steps</small></div><div class="workflow-arrow">↓</div><div class="workflow-node workflow-result"><span>04</span><b>Contribution</b><small>Costs stay visible</small></div></div></div></section>
<section class="marketing-value" id="value"><div class="eyebrow">BUILT FOR ECOMMERCE GROWTH</div><h2>Make every campaign useful before, during and after the sale.</h2><p class="section-intro">Connect the offer, reusable assets, customer follow-up and contribution review in one repeatable marketing workflow.</p><div class="marketing-grid">
<article class="card"><div class="feature-no">01 / PLAN</div><h3>Plan a conversion-focused campaign</h3><p>Define the customer, problem, offer, proof and next action. Keep campaign goals and the buyer journey clear before creating assets.</p></article>
<article class="card"><div class="feature-no">02 / CREATE</div><h3>Create reusable marketing assets</h3><p>Build landing-page copy, social drafts, email sequences, digital-product outlines and a seven-day launch calendar from one consistent offer.</p></article>
<article class="card"><div class="feature-no">03 / NURTURE</div><h3>Map customer follow-up</h3><p>Plan welcome, education, offer and post-purchase touchpoints with timing, purpose, consent checks and human review before sending.</p></article>
<article class="card"><div class="feature-no">04 / MEASURE</div><h3>Measure campaign contribution</h3><p>Record visits, leads, clicks, orders, refunds, discounts, fulfillment, platform fees and campaign spend. Compare conversion and contribution together.</p></article>
<article class="card"><div class="feature-no">05 / PROTECT</div><h3>Keep promotion economics visible</h3><p>Calculate a maximum discount from your selling price, product cost, channel fees, fulfillment and minimum contribution target before running a promotion.</p></article>
</div></section>
<section id="offer" class="marketing-value"><div class="eyebrow">YOUR FIRST CAMPAIGN, CLEARLY PACKAGED</div><h2>Start free. Upgrade to Pro when you are ready to generate complete campaign kits.</h2><p class="section-intro">Start with one product, one audience and one buyer problem. The free workspace helps you plan; Pro unlocks complete campaign-kit generation for $19/month. You can review, improve and launch every draft with a consistent message.</p><div class="marketing-grid"><article class="card"><div class="feature-no">YOU PROVIDE</div><h3>Your product and buyer basics</h3><p>Who it is for, the problem it solves, the offer, price, proof you can support and the next action you want buyers to take.</p></article><article class="card"><div class="feature-no">YOU RECEIVE</div><h3>Complete campaign kit</h3><p>Pro generates the complete kit: positioning, landing-page copy, email and social drafts, a digital-asset outline, a seven-day campaign plan, follow-up blueprint and measurement checklist. The free workspace supports planning and manual measurement.</p></article><article class="card"><div class="feature-no">YOU CAN DECIDE</div><h3>What to improve before launch</h3><p>Readiness and preflight checks flag missing proof, unclear calls to action, tracking gaps and promotion-economics questions before you publish.</p></article><article class="card"><div class="feature-no">YOU KEEP CONTROL</div><h3>No surprise sends or spend</h3><p>Drafts stay drafts. You edit and approve everything. BUY SMART does not currently send email or SMS, publish social posts, connect your store or spend ad budget.</p></article></div><p class="notice"><b>The practical value:</b> reduce scattered campaign preparation, keep the buyer promise consistent across assets and make the next improvement easier to choose. BUY SMART does not guarantee sales, revenue or profit.</p></section>
<section id="workflow" class="intelligence-section"><div class="eyebrow">FROM FIRST IDEA TO BETTER NEXT CAMPAIGN</div><h2>How BUY SMART works</h2><p class="section-intro">Start with one product or offer. Build the campaign assets in order, plan customer follow-up, then review real numbers to decide what to improve.</p><div class="intelligence-steps"><div class="intelligence-step"><b>01</b><h3>Set the offer</h3><p>Describe the buyer, their problem, the product promise and the action you want them to take.</p></div><div class="intelligence-step"><b>02</b><h3>Build the assets</h3><p>Create landing copy, social and email drafts, a digital asset outline and a launch calendar.</p></div><div class="intelligence-step"><b>03</b><h3>Plan follow-up</h3><p>Map the next customer touchpoints, timing, consent requirements and approval points.</p></div><div class="intelligence-step"><b>04</b><h3>Review contribution</h3><p>Enter campaign results and costs, compare the outcome and improve the next campaign.</p></div></div><p class="notice">Available today: campaign-kit drafts, saved private assets, follow-up blueprints, a margin-safe promotion planner and a manual scorecard. Automatic email/SMS sending, social publishing, store synchronization and live attribution are not active.</p></section>
<section class="marketing-proof card"><div><div class="eyebrow">A MORE CONNECTED MARKETING WORKFLOW</div><h2>Start with one offer. Leave with a plan you can act on.</h2><p>Create your free workspace to plan your offer and review contribution. Pro ($19/month) unlocks complete first-draft campaign kits and a private campaign library.</p></div><button id="public-start-bottom" class="primary">Start my free workspace</button></section>
<section id="faq" class="marketing-faq"><div class="eyebrow">COMMON QUESTIONS</div><h2>Common questions</h2>
<details><summary>What is BUY SMART?</summary><p>BUY SMART is an ecommerce marketing workspace for independent online businesses. It helps plan offers, create reusable campaign assets, map customer follow-up and review campaign contribution.</p></details>
<details><summary>Who gets the most value from BUY SMART?</summary><p>Independent ecommerce sellers and digital-product businesses that already have a product or offer and need a repeatable way to explain its value, prepare campaign assets, plan follow-up and review results. It is not a done-for-you ad agency or an automatic email sender.</p></details>
<details><summary>What do I get with the free workspace and Pro?</summary><p>The free workspace includes offer planning, a manual campaign scorecard and contribution checks. Pro ($19/month) generates a complete campaign kit: positioning, landing-page copy, social and email drafts, a digital asset outline, a seven-day campaign plan, a follow-up blueprint and a measurement checklist.  You provide the product and buyer details; review and edit every draft before use.</p></details>
<details><summary>Does BUY SMART send emails or publish social posts?</summary><p>Not yet. The current product prepares drafts and maps workflows. Sending, publishing and behavior-based triggers require future integrations and explicit authorization.</p></details>
<details><summary>How does BUY SMART help protect contribution?</summary><p>The Margin-Safe Promotion Planner uses your selling price, product cost, channel fee, shipping, other variable costs and minimum contribution target to estimate a maximum discount. It uses owner-entered assumptions and is not a guarantee.</p></details>
<details><summary>Are campaign results connected to my store automatically?</summary><p>No. The current scorecard uses numbers entered by the account owner. Store and analytics connections are not active, so the figures are not independently verified attribution.</p></details>
<details><summary>Does BUY SMART guarantee more revenue?</summary><p>No. Results depend on demand, the offer, traffic, pricing, product quality and customer experience. BUY SMART helps plan, follow up and measure; it cannot guarantee sales or profit.</p></details>
<details><summary>Can I start for free?</summary><p>Yes. Create a free account to use offer planning, contribution checks and the manual scorecard. Pro is $19/month and unlocks complete campaign-kit generation. See the <a href="/pricing.html">pricing page</a> for billing, cancellation and refund terms.</p></details>
</section>
<section id="contact" class="contact-section"><div><div class="eyebrow">CONTACT BUY SMART</div><h2>Have a question about your growth workflow?</h2><p class="section-intro">Send a note about your business and what you want to improve. Your inquiry will be delivered to the private BUY SMART Lead Inbox.</p><a class="button-link" href="#contact-form">Send a message</a></div>
<form id="contact-form" class="card contact-form"><h3>Send a message</h3><div class="field"><label for="contact-name">Your name</label><input id="contact-name" name="name" required maxlength="100" autocomplete="name" placeholder="Your name"></div><div class="field"><label for="contact-email">Email</label><input id="contact-email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="you@example.com"></div><div class="field"><label for="contact-business">Business (optional)</label><input id="contact-business" name="business" maxlength="120" placeholder="Your store or product"></div><div class="field"><label for="contact-message">What can we help with?</label><textarea id="contact-message" name="message" rows="4" maxlength="1500" required placeholder="Tell us what you want to improve…"></textarea></div><div aria-hidden="true" style="position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden"><label for="contact-website">Leave this field empty</label><input id="contact-website" name="website" tabindex="-1" autocomplete="off"></div><p class="small muted">Your message is used only to respond to your inquiry.</p><button class="primary" type="submit">Send message</button><div id="contact-status" class="small muted" role="status"></div></form></section>
<footer class="marketing-footer"><span>BUY SMART · Ecommerce marketing workspace for independent online businesses.</span><span>Drafts require review. No guaranteed results.</span><nav class="footer-links" aria-label="Pricing and policies"><a href="/pricing.html">Pricing</a><a href="/terms.html">Terms of Service</a><a href="/privacy.html">Privacy Policy</a><a href="/refunds.html">Refund Policy</a></nav></footer>
</main>`;
document.querySelector("#public-signin").onclick=()=>setRoute("/login");
document.querySelector("#public-start").onclick=()=>setRoute("/login");
document.querySelector("#public-start-bottom").onclick=()=>setRoute("/login");
document.querySelector("#contact-form").onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,status=document.querySelector("#contact-status"),button=form.querySelector("button[type=submit]");const name=document.querySelector("#contact-name").value.trim(),email=document.querySelector("#contact-email").value.trim(),business=document.querySelector("#contact-business").value.trim(),message=document.querySelector("#contact-message").value.trim(),website=document.querySelector("#contact-website").value;button.disabled=true;button.textContent="Sending…";status.textContent="";try{const {data,error}=await db.functions.invoke("submit-website-inquiry",{body:{name,email,business,message,website}});if(error)throw error;if(data?.error)throw new Error(data.error);status.textContent=data?.message||"Thanks — your message has been sent to BUY SMART.";form.reset();}catch(error){status.textContent=error.message||"We could not send your message. Please try again later.";}finally{button.disabled=false;button.textContent="Send message";}};
}
let authPending=false;
function authView(msg=""){if(currentRoute()!=="/login")setRoute("/login",true);app.innerHTML=`<div class="shell"><div class="auth card"><button id="back-home" class="ghost">← BUY SMART home</button><div class="brand"><div class="mark">B</div><div><h1>BUY SMART</h1><p>Ecommerce marketing workspace.</p></div></div><h2>Build campaigns that connect to contribution.</h2><p class="muted">Sign in to create reusable campaign assets, plan customer follow-up and review marketing results.</p><div id="notice" class="notice ${msg?"":"hidden"}" role="alert" aria-live="polite">${esc(msg)}</div><form id="auth-form" novalidate><div class="field"><label for="email">Email</label><input id="email" type="email" autocomplete="email" required></div><div class="field" style="margin-top:12px"><label for="password">Password</label><input id="password" type="password" minlength="${MIN_PASSWORD_LENGTH}" autocomplete="current-password" required aria-describedby="password-hint"></div><p id="password-hint" class="small muted">New accounts need a password of at least ${MIN_PASSWORD_LENGTH} characters.</p><div class="actions"><button class="primary" type="submit" id="signin">Sign in</button><button type="button" id="signup">Create account</button></div></form><p class="small"><button type="button" id="forgot-password" class="ghost">Forgot password?</button></p><p class="small muted">Your saved campaign assets, scorecards and customer records are private to your account.</p></div></div>`;
document.querySelector("#back-home").onclick=()=>publicView();
document.querySelector("#auth-form").onsubmit=async e=>{e.preventDefault();await submitAuth("signin")};
document.querySelector("#signup").onclick=async()=>{await submitAuth("signup")};
document.querySelector("#forgot-password").onclick=()=>{if(!authPending)forgotPasswordView(document.getElementById("email")?.value||"")};
}
function setAuthBusy(busy,mode){authPending=busy;for(const id of ["signin","signup","email","password","forgot-password"]){const el=document.getElementById(id);if(el)el.disabled=busy}const signin=document.getElementById("signin"),signup=document.getElementById("signup");if(signin)signin.textContent=busy&&mode==="signin"?"Signing in…":"Sign in";if(signup)signup.textContent=busy&&mode==="signup"?"Creating account…":"Create account"}
async function submitAuth(mode){
if(authPending)return;
const emailInput=document.getElementById("email"),passwordInput=document.getElementById("password");
if(!emailInput||!passwordInput)return;
const check=validateCredentials(mode,emailInput.value,passwordInput.value);
if(!check.ok){notice(check.message,"error");document.getElementById(check.field)?.focus();return}
setAuthBusy(true,mode);
try{
if(mode==="signup"){
const {data,error}=await db.auth.signUp({email:check.email,password:check.password,options:{emailRedirectTo:`${window.location.origin}/`}});
if(error){notice(friendlyAuthError("signup",error),"error");return}
if(data?.session){notice("Account created.","success");await load();return}
// With email confirmation on, Supabase returns an obfuscated user with no identities when the email is already registered.
if(Array.isArray(data?.user?.identities)&&data.user.identities.length===0){notice("An account with this email already exists. Sign in instead.","error");return}
notice("Check your email to confirm your account, then sign in.","success");
}else{
const {error}=await db.auth.signInWithPassword({email:check.email,password:check.password});
if(error){notice(friendlyAuthError("signin",error),"error");return}
await load();
}
}catch(error){notice(friendlyAuthError(mode,error),"error")}
finally{setAuthBusy(false,mode)}
}
let resetCooldownTimer=null;
function recoveryShell(content){return '<div class="shell"><div class="auth card"><div class="brand"><div class="mark">B</div><div><h1>BUY SMART</h1><p>Ecommerce marketing workspace.</p></div></div>'+content+'</div></div>';}
function clearRecovery(){recovery=null;rememberRecovery(null);}
function forgotPasswordView(initialEmail=""){
if(resetCooldownTimer){clearInterval(resetCooldownTimer);resetCooldownTimer=null;}
clearRecovery();
if(currentRoute()!=="/forgot-password")setRoute("/forgot-password",true);
app.innerHTML=recoveryShell('<h2>Reset your password</h2><p class="muted">Enter your account email and we will send you a link to choose a new password.</p><div id="notice" class="notice hidden" role="alert" aria-live="polite"></div><form id="forgot-password-form" novalidate><div class="field"><label for="reset-email">Email</label><input id="reset-email" type="email" autocomplete="email" required value="'+esc(initialEmail)+'"></div><div class="actions"><button class="primary" type="submit" id="send-reset">Send reset link</button><button type="button" class="ghost" id="reset-back">Back to sign in</button></div></form>');
const form=document.getElementById("forgot-password-form"),input=document.getElementById("reset-email"),button=document.getElementById("send-reset");
function stopTimer(){clearInterval(resetCooldownTimer);resetCooldownTimer=null;}
function update(){if(!form.isConnected){stopTimer();return;}const wait=resetRequester.remaining(),pending=resetRequester.isPending();button.disabled=pending||wait>0;button.textContent=pending?"Sending reset link…":wait>0?"Send again in "+wait+"s":"Send reset link";}
function startTimer(){if(!resetCooldownTimer&&form.isConnected&&resetRequester.remaining()>0)resetCooldownTimer=setInterval(()=>{update();if(resetRequester.remaining()<=0)stopTimer();},1000);}
document.getElementById("reset-back").onclick=()=>{if(currentUser){setRoute("/app",true);load().catch(()=>notice("Could not load your workspace. Refresh the page to try again.","error"));}else authView();};
form.onsubmit=async e=>{
e.preventDefault();
if(resetRequester.isPending())return;
const error=validateEmail(input.value);
if(error){notice(error,"error");input.focus();return;}
const pending=resetRequester.request(input.value,window.location.origin);
input.disabled=true;update();
try{const result=await pending;if(form.isConnected)notice(result.message,result.ok?"success":"error");}
catch{if(form.isConnected)notice("If an account exists, we sent a link to reset your password. Check your inbox and spam folder.","success");}
finally{input.disabled=false;update();startTimer();}
};
update();startTimer();
}
let passwordUpdatePending=false;
function resetPasswordView(){
history.replaceState(history.state,"",location.pathname+"#"+RESET_ROUTE);
if(recovery?.status==="checking"){
app.innerHTML=recoveryShell('<h2>Set new password</h2><p class="muted" role="status">Checking your password reset link…</p>');return;
}
if(!recovery||recovery.status!=="ready"){
app.innerHTML=recoveryShell('<h2>Password reset link unavailable</h2><div id="notice" class="notice error" role="alert">'+esc(RESET_INVALID_MESSAGE)+'</div><div class="actions"><button type="button" class="primary" id="request-new-reset">Request a new reset link</button><button type="button" class="ghost" id="reset-back">Back to sign in</button></div>');
document.getElementById("request-new-reset").onclick=()=>forgotPasswordView();
document.getElementById("reset-back").onclick=()=>{clearRecovery();authView();};
return;
}
app.innerHTML=recoveryShell('<h2>Set new password</h2><p class="muted">Choose a new password for your BUY SMART account.</p><div id="notice" class="notice hidden" role="alert" aria-live="polite"></div><form id="reset-password-form" novalidate><div class="field"><label for="new-password">New password</label><input id="new-password" type="password" minlength="'+MIN_PASSWORD_LENGTH+'" autocomplete="new-password" required aria-describedby="new-password-hint"></div><p id="new-password-hint" class="small muted">Use at least '+MIN_PASSWORD_LENGTH+' characters.</p><div class="field" style="margin-top:12px"><label for="confirm-password">Confirm new password</label><input id="confirm-password" type="password" minlength="'+MIN_PASSWORD_LENGTH+'" autocomplete="new-password" required></div><div class="actions"><button class="primary" type="submit" id="save-new-password">Save new password</button></div></form>');
const form=document.getElementById("reset-password-form");
form.onsubmit=async e=>{
e.preventDefault();
if(passwordUpdatePending)return;
const password=document.getElementById("new-password"),confirm=document.getElementById("confirm-password"),button=document.getElementById("save-new-password");
const check=validateNewPassword(password.value,confirm.value);
if(!check.ok){notice(check.message,"error");document.getElementById(check.field)?.focus();return;}
passwordUpdatePending=true;
for(const el of [password,confirm,button])el.disabled=true;
button.textContent="Saving new password…";
try{
const result=await saveNewPassword(db.auth,recovery?.userId,check.password,confirm.value);
if(!result.ok){
if(result.expired){clearRecovery();recovery={status:"invalid",userId:null};resetPasswordView();return;}
notice(result.message,"error");if(result.field)document.getElementById(result.field)?.focus();return;
}
clearRecovery();recoveryCompleting=true;
currentUser=result.user;
setRoute("/app",true);
try{await load();}
finally{recoveryCompleting=false;}
if(currentUser)notice("Your password has been updated. You are signed in to BUY SMART.","success");
}catch{notice("Could not finish opening your workspace. Refresh the page to try again.","error");}
finally{passwordUpdatePending=false;for(const el of [password,confirm,button])el.disabled=false;button.textContent="Save new password";}
};
}
async function finishRecovery(callback){
const previous=savedRecoveryUser();
if(callback&&callback.kind!=="saved")rememberRecovery(null);
recovery={status:"checking",userId:null};
let result;
try{result=await resolveRecovery(db.auth,callback,callback?.kind==="saved"?previous:null);}
catch{result={ok:false};}
if(result.ok){
currentUser=result.user;
recovery={status:"ready",userId:result.user.id};rememberRecovery(result.user.id);
}else{rememberRecovery(null);recovery={status:"invalid",userId:null};}
resetPasswordView();
}
function recoveryNavigation(){
const route=currentRoute();
const incoming=parseRecoveryCallback(location);
if(incoming&&incoming.kind!=="saved"){
const callback=prepareRecoveryCallback(window);
recovery={status:"checking",userId:null};resetPasswordView();
finishRecovery(callback);
return true;
}
if(route==="/forgot-password"){forgotPasswordView();return true;}
if(route===RESET_ROUTE||recovery){
if(!recovery){
const saved=savedRecoveryUser();
recovery=saved&&currentUser?.id===saved?{status:"ready",userId:saved}:{status:"invalid",userId:null};
}
resetPasswordView();return true;
}
return false;
}

function calc(d){const gross=Number(d.sale)||0,fees=gross*(Number(d.fee)||0)/100,returns=Number(d.returns)||0,total=(Number(d.buy)||0)+(Number(d.ship)||0)+(Number(d.pack)||0)+(Number(d.promo)||0)+returns+fees;const profit=gross-total,roi=Number(d.buy)>0?profit/Number(d.buy)*100:0,breakEven=(Number(d.buy)+Number(d.ship)+Number(d.pack)+Number(d.promo)+returns)/(1-(Number(d.fee)||0)/100);const target=Number(d.target)||0;const decision=profit>=target&&roi>=20?"BUY":profit>0?"REVIEW":"PASS";return{gross,fees,total,profit,roi,breakEven,decision}}
function render(){
// Only the ecommerce marketing workspace surfaces are reachable in the product shell.
// Customer workspace navigation is limited to the ecommerce marketing product.
tab=normalizeTab(tab);
if(currentRoute()!=="/app")setRoute("/app",true);

const nav=[["growth","Growth Studio","✳"],["crm","CRM & Leads","▧"],["billing","Plans & billing","◈"]];
const labels=Object.fromEntries(nav.map(x=>[x[0],x[1]]));
app.innerHTML=`<div class="workspace-shell"><aside class="workspace-sidebar"><a class="brand" href="#/app"><div class="mark">B</div><div><div class="brand-name">BUY SMART</div><p>Campaigns connected to contribution.</p></div></a><div class="sidebar-label">YOUR WORKSPACE</div><nav class="workspace-nav" aria-label="Workspace navigation">${nav.map(([id,label,icon])=>`<button data-tab="${id}" class="${tab===id?"active":""}"><span class="nav-icon">${icon}</span>${label}</button>`).join("")}</nav><div class="sidebar-bottom"><div class="sidebar-account"><span class="account-avatar">${esc((currentUser?.email||"U").slice(0,1).toUpperCase())}</span><div><b>My account</b><small>${esc(currentUser?.email||"")}</small></div></div><button id="logout" class="sidebar-signout">↗ &nbsp; Sign out</button></div></aside><main class="workspace-main"><header class="workspace-topbar"><div><span class="topbar-kicker">BUY SMART</span><span class="topbar-divider">/</span><b>${labels[tab]||"Overview"}</b></div><div class="topbar-status"><i class="live-dot"></i> Secure workspace</div></header><section class="workspace-welcome"><div><div class="eyebrow">YOUR ECOMMERCE GROWTH WORKSPACE</div><h1>${labels[tab]||"Growth Studio"}</h1><p>Build the campaign, prepare the next customer touchpoint and measure contribution with clear owner review.</p></div><div class="welcome-date"><span>SIGNED IN AS</span><b>${esc(currentUser?.email||"")}</b></div></section><div id="notice" class="notice hidden"></div><div id="panel" class="workspace-panel"></div><footer class="workspace-footnote">Campaign drafts require review. Sending, publishing, store synchronization and attribution are not active unless a connected and authorized integration is explicitly enabled.</footer></main></div>`;
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});
document.querySelector("#logout").onclick=async()=>{try{await db.auth.signOut()}catch{}currentUser=null;authView()};
renderPanel().catch(()=>{const p=document.querySelector("#panel");if(p)p.innerHTML=`<div class="notice error">This section could not be loaded. Refresh the page to try again.</div>`});
}
let currentUser=null;
async function renderPanel(){
const p=document.querySelector("#panel");
if(!p)return;
if(tab==="growth"){await mountGrowthStudio({db,user:currentUser,esc,notice});return}
if(tab==="crm"){mountCrm(p,db,currentUser,notice,esc);return}
if(tab==="billing"){p.innerHTML=`<div class="grid"><div class="card span-12"><h3>Your BUY SMART membership</h3><p class="small muted">Manage your current subscription securely with Paddle, or review the single Pro plan at $19/month.</p><div id="billing-status" class="notice" aria-live="polite">Loading membership…</div><div class="actions"><a class="button-link primary-link" href="/pricing.html">Compare plans and subscribe</a><button id="manage-paddle-billing" class="hidden">Manage subscription, invoices and payment method</button></div></div><div class="card span-12"><h3>How paid access works</h3><p class="small muted">Pro is $19/month and unlocks complete campaign-kit generation. Your allowance is checked on the server; checkout completion alone never grants access.</p><p class="small muted">You can receive a full refund on the first payment of a new BUY SMART paid subscription if you request it within 14 days of that payment. Renewal payments are non-refundable. Cancellation stops future renewals; without a refund, access continues through the paid period.</p><p class="small muted">Billing, cancellation and payment methods are managed by Paddle. See the <a href="/terms.html">Terms</a> and <a href="/refunds.html">Refund Policy</a>, and the <a href="/privacy.html">Privacy Policy</a>.</p></div></div>`;const status=document.querySelector("#billing-status");const {data:ent,error}=await db.from("account_entitlements").select("plan,status,current_period_end").eq("user_id",currentUser.id).maybeSingle();const plan=ent?.plan||"free";status.textContent=error?"Membership status unavailable":("Current plan: "+plan+" · status: "+(ent?.status||"inactive")+(ent?.current_period_end?" · period ends: "+new Date(ent.current_period_end).toLocaleDateString():""));const manage=document.querySelector("#manage-paddle-billing");if(ent&&["pro"].includes(plan)&&["active","trialing","past_due","canceled"].includes(ent.status))manage.classList.remove("hidden");manage.onclick=async()=>{manage.disabled=true;const prior=manage.textContent;manage.textContent="Opening secure billing portal…";try{const {data,error}=await db.functions.invoke("paddle-portal-session",{body:{}});if(error||!data?.portal_url){notice(data?.error||error?.message||"Billing portal is not available yet.","error");manage.disabled=false;manage.textContent=prior;return}const portal=new URL(data.portal_url);if(portal.protocol!=="https:"||portal.hostname!=="customer-portal.paddle.com")throw new Error("Paddle returned an invalid portal link.");window.location.assign(portal.href)}catch(e){notice(e.message||"Could not open billing portal.","error");manage.disabled=false;manage.textContent=prior}}}
tab="growth";
await mountGrowthStudio({db,user:currentUser,esc,notice});
}

let proVerificationRunning=false;
async function verifyProAfterCheckout(subscribe,status){
if(proVerificationRunning)return;proVerificationRunning=true;
const userId=currentUser?.id;
try{
const result=await waitForPaidEntitlement(async()=>{const {data,error}=await db.from("account_entitlements").select("plan,status,current_period_end,updated_at").eq("user_id",userId).maybeSingle();if(error)throw error;return data},ent=>hasPaidPlan(ent));
if(currentUser?.id!==userId)return;
if(result.paid){
const ent=result.entitlement;
const activePlan=ent?.plan||"pro";
const planLabel=activePlan.charAt(0).toUpperCase()+activePlan.slice(1);
if(status?.isConnected)status.textContent="Current plan: "+activePlan+" · status: "+(ent?.status||"active")+(ent?.current_period_end?" · period ends: "+new Date(ent.current_period_end).toLocaleDateString():"");
notice("Your BUY SMART "+planLabel+" subscription is active.","success");
if(tab==="billing")render();
}else{
if(subscribe?.isConnected){subscribe.disabled=false;subscribe.textContent="Check plan access again"}
notice("Payment completed, but paid access has not appeared yet. It can take a minute. Use Check plan access again or refresh this page shortly.","error");
if(subscribe?.isConnected)subscribe.onclick=()=>{subscribe.disabled=true;subscribe.textContent="Verifying plan access…";verifyProAfterCheckout(subscribe,status)};
}
}finally{proVerificationRunning=false}
}
function tableHtml(rows){return `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Status</th><th>Buy cost</th><th>Expected sale</th><th></th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.item_name)}</td><td><span class="pill">${esc(x.status)}</span></td><td>${money(x.purchase_cost)}</td><td>${money(x.expected_sale_price)}</td><td><button data-sold="${x.id}">Record sale</button><button class="danger ghost" data-delete="${x.id}">Delete</button></td></tr>`).join("")}</tbody></table></div>`}
function renderInventory(){const t=document.querySelector("#inventory-table");t.innerHTML=inventory.length?tableHtml(inventory):'<div class="empty">Your inventory is empty. Evaluate a deal and save it here.</div>';t.querySelectorAll("[data-sold]").forEach(b=>b.onclick=async()=>{const row=inventory.find(x=>x.id===b.dataset.sold);if(!row||row.status==="sold")return;const sale=prompt("Actual sale price ($)",String(row.expected_sale_price||""));if(sale===null)return;const fees=prompt("Actual marketplace fees ($)","0");if(fees===null)return;const other=prompt("Actual additional costs ($)","0");if(other===null)return;const values=[sale,fees,other].map(Number);if(!validateSaleRecord(sale,fees,other).ok){notice("Enter a sale price above zero and valid non-negative costs.","error");return}const {error}=await db.from("inventory_items").update({status:"sold",actual_sale_price:values[0],actual_fees:values[1],actual_other_costs:values[2],sold_at:new Date().toISOString()}).eq("id",row.id);if(error)notice(inventoryErrorMessage(error.message),"error");else{notice("Sale recorded. Realized profit has been updated.","success");await refresh()}});t.querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this inventory item?"))return;const {error}=await db.from("inventory_items").delete().eq("id",b.dataset.delete);if(error)notice(error.message,"error");else await refresh()})}
async function loadComparables(){const t=document.querySelector("#comps-table"),summary=document.querySelector("#evidence-summary");const [{data,error},{data:events,error:eventError}]=await Promise.all([db.from("comparable_sales").select("id,item_description,sold_price,sale_status,evidence_type,condition,marketplace,created_at").order("created_at",{ascending:false}).limit(100),db.from("evidence_verification_events").select("comparable_sale_id,provider,verification_status,verified_sold_price,verified_sale_at,checked_at").eq("verification_status","verified").order("checked_at",{ascending:false}).limit(500)]);if(error||eventError){t.textContent=error?.message||eventError?.message||"Could not load evidence.";return}const rows=data||[],checks=events||[],counts=summarizeComparableEvidence(rows,checks);const labels=[["verified_completed_sale","Verified completed sales"],["user_reported_sale","User-reported sold (unverified)"],["active_asking_price","Active asking prices"],["retail_price_reference","Retail / price-history references"],["unknown","Unknown evidence type"]];summary.innerHTML=labels.map(([key,label])=>`<div class="card"><div class="small muted">${label}</div><div class="metric">${counts[key]}</div></div>`).join("");t.innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>Item</th><th>Evidence type</th><th>Price</th><th>Condition</th><th>Source / sale date</th></tr></thead><tbody>${rows.map(x=>{const q=classifyComparableEvidence(x,checks);return `<tr><td>${esc(x.item_description)}</td><td><span class="pill">${esc(q.label)}</span></td><td>${money(q.price)}</td><td>${esc(x.condition)}</td><td>${esc(q.provider||x.marketplace||"Source not recorded")}${q.saleAt?" · "+esc(new Date(q.saleAt).toLocaleDateString()):""}</td></tr>`}).join("")}</tbody></table></div>`:'<div class="empty">No comparable records added yet.</div>'}
async function addComparable(){const name=document.querySelector("#comp-name").value.trim(),price=num("comp-price"),type=document.querySelector("#comp-type").value,url=document.querySelector("#comp-url").value.trim();if(!name||price<=0){notice("Enter a description and a price greater than zero.","error");return}if(url&&!/^https:\/\//i.test(url)){notice("Source URL must use HTTPS.","error");return}const {error}=await db.from("comparable_sales").insert({user_id:currentUser.id,item_description:name,sold_price:price,sale_status:type,condition:document.querySelector("#comp-condition").value,marketplace:document.querySelector("#comp-market").value.trim()||null,source_url:url||null});if(error)notice(error.message,"error");else{notice("Saved as user-reported evidence; it is not independently verified.","success");document.querySelector("#comp-name").value="";await loadComparables()}}
async function refresh(){inventory=[];render()}
async function readClaims(){try{const {data,error}=await db.auth.getClaims();return {claims:data?.claims??null,error:error??null}}catch(error){return {claims:null,error}}}
async function load(){if(recovery&&!recoveryCompleting){resetPasswordView();return}const {claims,error:claimsError}=await readClaims();if(claimsError||!claims?.sub){currentUser=null;if(currentRoute()==="/login")authView();else publicView();return}const {data:{user},error}=await db.auth.getUser();if(error||!user||user.id!==claims.sub){currentUser=null;authView(error?.message||"Please sign in again.");return}currentUser=user;if(currentRoute()!=="/app")setRoute("/app",true);await refresh()}
window.addEventListener("hashchange",()=>{if(recoveryNavigation())return;if(!currentUser){signedOutView()}else if(currentHashKind()==="unknown"){notFoundView();document.querySelector("#not-found-home").onclick=()=>{setRoute("/app",true);render()};document.querySelector("#not-found-signin").classList.add("hidden")}else if(currentRoute()!=="/app"){setRoute("/app",true);render()}else render()});
db.auth.onAuthStateChange((event,session)=>{if(recovery){if(event==="SIGNED_OUT"){rememberRecovery(null);currentUser=null;recovery={status:"invalid",userId:null};if(recoveryViewsReady)resetPasswordView();}else if(session?.user){currentUser=session.user;}return;}if(session?.user){currentUser=session.user;if(currentRoute()!=="/app"&&currentHashKind()!=="unknown")setRoute("/app",true);queueMicrotask(()=>load().catch(()=>{notice("Could not load your workspace. Refresh the page to try again.","error")}))}else{currentUser=null;if(currentRoute()==="/forgot-password"&&document.getElementById("forgot-password-form"))return;signedOutView()}});
recoveryViewsReady=true;
if(initialRecovery)await finishRecovery(initialRecovery);
else if(recovery)resetPasswordView();
else{const {claims,error:claimsError}=await readClaims();if(!claimsError&&claims?.sub)await load();else signedOutView();}
if(!currentUser)scrollToSection();
