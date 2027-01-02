import { buildWebsiteInquiryContact } from "./crm-lead-conversion.js";

export function mountCrm(root, db, user, notice, esc) {
  let rows = [];
  let query = "";
  let stageFilter = "all";
  let editing = null;
  const isOwner = String(user.email || "").toLowerCase() === "chancewhiting99@gmail.com";
  const money = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(Number(n)||0);
  const stages = ["new","qualified","proposal","customer","inactive"];
  const today = new Date().toISOString().slice(0,10);
  const consentSection = String.raw`
      <section class="card crm-consent-panel">
        <div class="section-head"><div><div class="eyebrow">PERMISSION &amp; CONTACT SAFETY</div><h3>Consent and suppression records</h3></div><span class="small muted">Evidence ledger</span></div>
        <p class="small muted">Record what a person actually agreed to, withdrew, or asked you to stop. These are owner-recorded notes, not independently verified consent. SoldMargin does not send messages.</p>
        <div class="crm-consent-grid">
          <form id="crm-consent-form" class="crm-form crm-ledger-form">
            <h4>Record consent or withdrawal</h4>
            <div class="field"><label for="crm-consent-contact">Contact *</label><select id="crm-consent-contact" required><option value="">Choose a CRM contact</option></select></div>
            <div class="field"><label for="crm-consent-action">Record *</label><select id="crm-consent-action"><option value="granted">Granted — person agreed</option><option value="revoked">Withdrawn — person opted out</option></select></div>
            <div class="field"><label for="crm-consent-channel">Channel *</label><select id="crm-consent-channel"><option value="email">Email</option><option value="sms">SMS</option></select></div>
            <div class="field"><label for="crm-consent-purpose">Purpose *</label><select id="crm-consent-purpose"><option value="marketing">Marketing</option><option value="transactional">Transactional</option><option value="service_update">Service update</option></select></div>
            <div class="field full" id="crm-consent-disclosure-field"><label for="crm-consent-disclosure">Exact disclosure shown to the person *</label><textarea id="crm-consent-disclosure" rows="3" maxlength="4000" placeholder="Paste the exact wording the person agreed to. Do not paraphrase."></textarea></div>
            <div class="field" id="crm-consent-policy-field"><label for="crm-consent-policy">Policy / disclosure version *</label><input id="crm-consent-policy" maxlength="80" placeholder="e.g. 2027-01"></div>
            <div class="actions"><button class="primary" type="submit">Save consent event</button></div>
          </form>
          <form id="crm-suppression-form" class="crm-form crm-ledger-form">
            <h4>Record a stop request or reviewed release</h4>
            <div class="field"><label for="crm-suppression-contact">Contact *</label><select id="crm-suppression-contact" required><option value="">Choose a CRM contact</option></select></div>
            <div class="field"><label for="crm-suppression-action">Record *</label><select id="crm-suppression-action"><option value="suppressed">Suppress — do not contact</option><option value="released">Release — owner reviewed</option></select></div>
            <div class="field"><label for="crm-suppression-channel">Scope *</label><select id="crm-suppression-channel"><option value="all">All channels</option><option value="email">Email only</option><option value="sms">SMS only</option></select></div>
            <div class="field"><label for="crm-suppression-purpose">Purpose scope</label><select id="crm-suppression-purpose"><option value="">All purposes</option><option value="marketing">Marketing</option><option value="transactional">Transactional</option><option value="service_update">Service update</option></select></div>
            <div class="field"><label for="crm-suppression-reason">Reason *</label><select id="crm-suppression-reason"><option value="unsubscribe">Unsubscribe</option><option value="complaint">Complaint</option><option value="hard_bounce">Hard bounce</option><option value="manual_request">Manual request</option><option value="legal_requirement">Legal requirement</option><option value="provider_block">Provider block</option></select></div>
            <div class="field full"><label for="crm-suppression-evidence">Evidence / review note <span class="muted">(required for release)</span></label><textarea id="crm-suppression-evidence" rows="3" maxlength="2000" placeholder="What happened? For a release, document the review and the new affirmative request."></textarea></div>
            <div class="actions"><button class="primary" type="submit">Save suppression event</button></div>
          </form>
        </div>
        <div class="crm-ledger-notice notice">A suppression release alone never restores marketing eligibility. A fresh, evidenced consent grant after the release is required. Provider events, automated eligibility checks and message sending are not connected.</div>
        <div class="section-head crm-ledger-history-head"><h4>Recent permission history</h4><button type="button" id="crm-ledger-refresh">Refresh history</button></div>
        <div id="crm-ledger-history"><div class="empty">Loading permission history…</div></div>
      </section>`;
  root.innerHTML = `
    <div class="crm-wrap">
      <div class="crm-heading"><div><div class="eyebrow">CUSTOMER RELATIONSHIP MANAGEMENT</div><h2>Keep every opportunity moving.</h2><p class="muted">A private contact list with clear stages, notes and next steps. Your records stay inside your signed-in account.</p></div><div class="crm-kpis" id="crm-kpis"></div></div>
      ${isOwner ? `<section class="card" style="margin-bottom:18px"><div class="section-head"><div><div class="eyebrow">PRIVATE WEBSITE INBOX</div><h3>New website inquiries</h3></div><span class="small muted" id="inquiry-count">Loading…</span></div><div id="inquiry-list"><div class="empty">Loading website inquiries…</div></div></section>` : ""}
      <div class="grid">
        <section class="card span-4"><h3 id="crm-form-title">Add a contact</h3>
          <form id="crm-form" class="crm-form">
            <div class="field"><label for="crm-name">Name *</label><input id="crm-name" maxlength="160" required placeholder="Jordan Lee"></div>
            <div class="field"><label for="crm-email">Email</label><input id="crm-email" type="email" maxlength="254" placeholder="jordan@example.com"></div>
            <div class="field"><label for="crm-company">Business</label><input id="crm-company" maxlength="160" placeholder="Company or store"></div>
            <div class="field"><label for="crm-phone">Phone</label><input id="crm-phone" maxlength="40" placeholder="Optional"></div>
            <div class="field"><label for="crm-stage">Stage</label><select id="crm-stage"><option value="new">New lead</option><option value="qualified">Qualified</option><option value="proposal">Proposal</option><option value="customer">Customer</option><option value="inactive">Inactive</option></select></div>
            <div class="field"><label for="crm-value">Potential value ($)</label><input id="crm-value" type="number" min="0" step=".01" value="0"></div>
            <div class="field"><label for="crm-followup">Next follow-up</label><input id="crm-followup" type="date"></div>
            <div class="field"><label for="crm-source">How they found you</label><input id="crm-source" maxlength="120" placeholder="Referral, website, event…"></div>
            <div class="field full"><label for="crm-notes">Notes / next action</label><textarea id="crm-notes" rows="4" maxlength="5000" placeholder="What do they need? What should happen next?"></textarea></div>
            <div class="actions"><button class="primary" type="submit" id="crm-save">Save contact</button><button type="button" id="crm-cancel" class="ghost hidden">Cancel edit</button></div>
          </form>
        </section>
        <section class="card span-8"><div class="section-head"><h3>Contacts and pipeline</h3><span class="small muted" id="crm-count"></span></div>
          <div class="crm-filters"><input id="crm-search" placeholder="Search name, business or email" aria-label="Search contacts"><select id="crm-filter" aria-label="Filter by stage"><option value="all">All stages</option><option value="new">New</option><option value="qualified">Qualified</option><option value="proposal">Proposal</option><option value="customer">Customer</option><option value="inactive">Inactive</option><option value="due">Follow-up due</option></select></div>
          <div id="crm-list" class="crm-list"><div class="empty">Loading your contacts…</div></div>
        </section>
      </div>
      ${consentSection}
      <p class="small muted crm-footnote">CRM records are private to this account. Follow-up dates are reminders only; SoldMargin does not send messages or contact people automatically.</p>
    </div>`;
  const el = id => root.querySelector("#"+id);
  const setForm = row => {
    editing = row?.id || null;
    el("crm-form-title").textContent = editing ? "Edit contact" : "Add a contact";
    el("crm-save").textContent = editing ? "Update contact" : "Save contact";
    el("crm-cancel").classList.toggle("hidden",!editing);
    el("crm-name").value=row?.full_name||"";
    el("crm-email").value=row?.email||"";
    el("crm-company").value=row?.company||"";
    el("crm-phone").value=row?.phone||"";
    el("crm-stage").value=row?.stage||"new";
    el("crm-value").value=row?.estimated_value??0;
    el("crm-followup").value=row?.next_follow_up||"";
    el("crm-source").value=row?.source||"";
    el("crm-notes").value=row?.notes||"";
  };
  const draw = () => {
    const due = rows.filter(x=>x.next_follow_up && x.next_follow_up<=today && x.stage!=="inactive").length;
    const value = rows.filter(x=>x.stage!=="inactive").reduce((a,x)=>a+Number(x.estimated_value||0),0);
    el("crm-kpis").innerHTML = `<div><b>${rows.length}</b><span>Contacts</span></div><div><b>${due}</b><span>Follow-ups due</span></div><div><b>${money(value)}</b><span>Open pipeline</span></div>`;
    const filtered = rows.filter(x => (stageFilter==="all" || (stageFilter==="due" ? x.next_follow_up && x.next_follow_up<=today && x.stage!=="inactive" : x.stage===stageFilter)) && [x.full_name,x.email,x.company,x.source].join(" ").toLowerCase().includes(query));
    el("crm-count").textContent = filtered.length+" shown";
    el("crm-list").innerHTML = filtered.length ? filtered.map(x=>`
      <article class="crm-contact">
        <div class="crm-contact-main"><div class="crm-contact-top"><b>${esc(x.full_name)}</b><span class="pill stage-${esc(x.stage)}">${esc(x.stage)}</span></div>
        <div class="small muted">${esc(x.company||"No business added")}${x.email?" · "+esc(x.email):""}${x.phone?" · "+esc(x.phone):""}</div>
        <div class="crm-meta"><span>Potential value: <b>${money(x.estimated_value)}</b></span><span>Follow-up: <b>${x.next_follow_up?esc(x.next_follow_up):"Not set"}</b></span>${x.source?"<span>Source: "+esc(x.source)+"</span>":""}</div>
        ${x.notes?"<p class='crm-notes'>"+esc(x.notes)+"</p>":""}</div>
        <div class="crm-actions"><button type="button" data-edit="${x.id}">Edit</button><button type="button" class="danger ghost" data-delete="${x.id}">Delete</button></div>
      </article>`).join("") : '<div class="empty">No matching contacts yet. Add your first lead using the form.</div>';
    el("crm-list").querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{setForm(rows.find(x=>x.id===b.dataset.edit));root.querySelector(".crm-wrap").scrollIntoView({behavior:"smooth",block:"start"})});
    el("crm-list").querySelectorAll("[data-delete]").forEach(b=>b.onclick=async()=>{const row=rows.find(x=>x.id===b.dataset.delete);if(!row||!confirm("Delete "+row.full_name+" from your CRM?"))return;const {error}=await db.from("crm_contacts").delete().eq("id",row.id).eq("user_id",user.id);if(error)notice(error.message,"error");else{notice("Contact deleted.","success");await load()}});
  };
  async function load(){el("crm-list").innerHTML='<div class="empty">Refreshing contacts…</div>';const {data,error}=await db.from("crm_contacts").select("*").eq("user_id",user.id).order("updated_at",{ascending:false}).limit(500);if(error){el("crm-list").innerHTML='<div class="notice error">'+esc(error.message)+'</div>';return}rows=data||[];draw()}
  el("crm-form").onsubmit=async e=>{e.preventDefault();const full_name=el("crm-name").value.trim(),estimated_value=Number(el("crm-value").value||0);if(!full_name||!Number.isFinite(estimated_value)||estimated_value<0){notice("Enter a name and a valid non-negative value.","error");return}
    const payload={user_id:user.id,full_name,email:el("crm-email").value.trim()||null,company:el("crm-company").value.trim()||null,phone:el("crm-phone").value.trim()||null,stage:el("crm-stage").value,estimated_value,next_follow_up:el("crm-followup").value||null,source:el("crm-source").value.trim()||null,notes:el("crm-notes").value.trim()||null,updated_at:new Date().toISOString()};
    const result=editing?await db.from("crm_contacts").update(payload).eq("id",editing).eq("user_id",user.id):await db.from("crm_contacts").insert(payload);
    if(result.error){notice(result.error.message,"error");return}notice(editing?"Contact updated.":"Contact added.","success");setForm(null);await load();
  };
  el("crm-cancel").onclick=()=>setForm(null);
  el("crm-search").oninput=e=>{query=e.target.value.trim().toLowerCase();draw()};
  el("crm-filter").onchange=e=>{stageFilter=e.target.value;draw()};
  async function loadLeads(){
    if(!isOwner)return;
    const host=el("inquiry-list"),count=el("inquiry-count");
    const {data,error}=await db.from("website_inquiries").select("id,full_name,email,business,message,status,created_at").order("created_at",{ascending:false}).limit(100);
    if(error){host.innerHTML='<div class="notice error">'+esc(error.message)+'</div>';count.textContent="Unavailable";return}
    const leads=data||[];count.textContent=leads.length+" total";
    host.innerHTML=leads.length?leads.map(x=>`<article class="crm-contact"><div class="crm-contact-main"><div class="crm-contact-top"><b>${esc(x.full_name)}</b><span class="pill stage-${esc(x.status)}">${esc(x.status)}</span></div><div class="small muted">${esc(x.email)}${x.business?" · "+esc(x.business):""} · ${esc(new Date(x.created_at).toLocaleString())}</div><p class="crm-notes">${esc(x.message)}</p></div><div class="crm-actions"><button type="button" data-convert="${x.id}">Convert to CRM</button><label class="small" for="inquiry-${x.id}">Status</label><select id="inquiry-${x.id}" data-inquiry-status="${x.id}"><option value="new" ${x.status==="new"?"selected":""}>New</option><option value="contacted" ${x.status==="contacted"?"selected":""}>Contacted</option><option value="closed" ${x.status==="closed"?"selected":""}>Closed</option></select></div></article>`).join(""):'<div class="empty">No website inquiries yet. Messages submitted through the public contact form will appear here.</div>';
    host.querySelectorAll("[data-convert]").forEach(button=>button.onclick=async()=>{const inquiry=leads.find(item=>item.id===button.dataset.convert);if(!inquiry)return;button.disabled=true;const payload=buildWebsiteInquiryContact(inquiry,user.id);const {error}=await db.from("crm_contacts").insert(payload);if(error){const {data:existing}=await db.from("crm_contacts").select("id").eq("user_id",user.id).eq("source_inquiry_id",inquiry.id).maybeSingle();if(existing)notice("This inquiry is already in your CRM.","success");else{notice("Could not convert inquiry: "+error.message,"error");button.disabled=false;return}}else notice("Inquiry added to your CRM. No message was sent and no marketing consent was assumed.","success");await load();await loadLeads()});
    host.querySelectorAll("[data-inquiry-status]").forEach(select=>select.onchange=async()=>{const {error}=await db.from("website_inquiries").update({status:select.value,updated_at:new Date().toISOString()}).eq("id",select.dataset.inquiryStatus);if(error){notice(error.message,"error");await loadLeads()}else notice("Inquiry status updated.","success")});
  }
  const consentTables = {
    consent: "crm_contact_consent_events",
    suppression: "crm_contact_suppression_events"
  };
  const contactOptionHtml = () => '<option value="">Choose a CRM contact</option>' + rows.map(row =>
    '<option value="' + esc(row.id) + '">' + esc(row.full_name) + (row.email ? ' · ' + esc(row.email) : '') + '</option>'
  ).join("");
  function refreshConsentContactOptions() {
    for (const id of ["crm-consent-contact", "crm-suppression-contact"]) {
      const select = el(id), previous = select.value;
      select.innerHTML = contactOptionHtml();
      if (rows.some(row => row.id === previous)) select.value = previous;
    }
  }
  function syncConsentForm() {
    const granted = el("crm-consent-action").value === "granted";
    el("crm-consent-disclosure-field").classList.toggle("hidden", !granted);
    el("crm-consent-policy-field").classList.toggle("hidden", !granted);
    el("crm-consent-disclosure").required = granted;
    el("crm-consent-policy").required = granted;
  }
  function syncSuppressionForm() {
    const release = el("crm-suppression-action").value === "released";
    el("crm-suppression-evidence").required = release;
    el("crm-suppression-evidence").placeholder = release
      ? "Required: document who reviewed the request and the fresh affirmative permission."
      : "Optional context about the stop request or source.";
  }
  const eventDate = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Timestamp unavailable" : date.toLocaleString();
  };
  async function loadConsentHistory() {
    const host = el("crm-ledger-history");
    host.innerHTML = '<div class="empty">Loading permission history…</div>';
    const [consentResult, suppressionResult] = await Promise.all([
      db.from(consentTables.consent).select("id,contact_id,channel,purpose,action,source,consent_text,policy_version,occurred_at").eq("user_id", user.id).order("occurred_at", {ascending:false}).limit(150),
      db.from(consentTables.suppression).select("id,contact_id,channel,purpose,action,reason,source,evidence,occurred_at").eq("user_id", user.id).order("occurred_at", {ascending:false}).limit(150)
    ]);
    const failure = consentResult.error || suppressionResult.error;
    if (failure) {
      host.innerHTML = '<div class="notice error">Permission history is not available yet. The consent-ledger database migration must be reviewed and deployed before these controls can be used. Details: ' + esc(failure.message) + '</div>';
      return;
    }
    const contactNames = new Map(rows.map(row => [row.id, row.full_name]));
    const events = [
      ...(consentResult.data || []).map(event => ({...event, ledgerType:"Consent"})),
      ...(suppressionResult.data || []).map(event => ({...event, ledgerType:"Suppression"}))
    ].sort((a,b) => new Date(b.occurred_at) - new Date(a.occurred_at)).slice(0,100);
    host.innerHTML = events.length ? '<div class="table-wrap"><table class="crm-ledger-table"><thead><tr><th>When</th><th>Contact</th><th>Record</th><th>Scope</th><th>Evidence</th></tr></thead><tbody>' +
      events.map(event => {
        const detail = event.ledgerType === "Consent"
          ? (event.action === "granted" ? "Granted" : "Withdrawn") + " · " + (event.policy_version ? "Policy " + esc(event.policy_version) : "No policy version")
          : (event.action === "suppressed" ? "Suppressed" : "Released") + " · " + esc(event.reason.replaceAll("_"," "));
        const evidence = event.ledgerType === "Consent"
          ? (event.action === "granted" ? esc(event.consent_text || "Disclosure not available") : "Withdrawal recorded")
          : esc(event.evidence?.review || event.evidence?.note || (event.source === "manual" ? "Owner-recorded evidence" : "Provider evidence"));
        return '<tr><td>' + esc(eventDate(event.occurred_at)) + '</td><td>' + esc(contactNames.get(event.contact_id) || "Deleted contact") + '</td><td>' + esc(event.ledgerType + " · " + event.action) + '</td><td>' + esc(event.channel + " / " + (event.purpose || "all purposes")) + '</td><td class="crm-ledger-evidence">' + evidence + '</td></tr>';
      }).join("") + '</tbody></table></div>' : '<div class="empty">No consent or suppression events recorded yet.</div>';
  }
  el("crm-consent-action").onchange = syncConsentForm;
  el("crm-suppression-action").onchange = syncSuppressionForm;
  el("crm-ledger-refresh").onclick = loadConsentHistory;
  el("crm-consent-form").onsubmit = async event => {
    event.preventDefault();
    const { buildConsentLedgerInsert } = await import("./consent-ledger.js");
    const built = buildConsentLedgerInsert({
      userId:user.id, contactId:el("crm-consent-contact").value, channel:el("crm-consent-channel").value,
      purpose:el("crm-consent-purpose").value, action:el("crm-consent-action").value,
      consentText:el("crm-consent-disclosure").value, policyVersion:el("crm-consent-policy").value
    });
    if (built.error) { notice(built.error,"error"); return; }
    const {error} = await db.from(consentTables.consent).insert(built.data);
    if (error) { notice(error.message,"error"); return; }
    notice("Consent event appended to the evidence ledger. No message was sent.","success");
    el("crm-consent-form").reset(); syncConsentForm(); await loadConsentHistory();
  };
  el("crm-suppression-form").onsubmit = async event => {
    event.preventDefault();
    const { buildSuppressionLedgerInsert } = await import("./consent-ledger.js");
    const note = el("crm-suppression-evidence").value.trim();
    const built = buildSuppressionLedgerInsert({
      userId:user.id, contactId:el("crm-suppression-contact").value, channel:el("crm-suppression-channel").value,
      purpose:el("crm-suppression-purpose").value, action:el("crm-suppression-action").value,
      reason:el("crm-suppression-reason").value, evidence:note ? {note, recorded_by:"account_owner"} : {}
    });
    if (built.error) { notice(built.error,"error"); return; }
    const {error} = await db.from(consentTables.suppression).insert(built.data);
    if (error) { notice(error.message,"error"); return; }
    notice("Suppression event appended. A release does not restore eligibility without fresh consent.","success");
    el("crm-suppression-form").reset(); syncSuppressionForm(); await loadConsentHistory();
  };
  syncConsentForm(); syncSuppressionForm(); refreshConsentContactOptions();
  loadConsentHistory();
  const originalLoad = load;
  load = async function() { await originalLoad(); refreshConsentContactOptions(); };

  load();
  if(isOwner)loadLeads();
}
