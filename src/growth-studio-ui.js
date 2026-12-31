import { buildGrowthPack, formatGrowthPack } from "./growth-studio.js";

export async function mountGrowthStudio({ db, user, esc, notice }) {
  const panel = document.querySelector("#panel");
  panel.innerHTML = '<div class="grid">' +
    '<div class="card span-8"><h3>Build a complete growth campaign kit</h3>' +
    '<p class="small muted">Turn one offer into a landing-page draft, social posts, a three-email sequence, a seven-day campaign plan, a follow-up automation blueprint and a measurement checklist. The starter generator runs locally with no paid AI API calls.</p>' +
    '<div class="fields">' +
    '<div class="field"><label>Business / brand name</label><input id="growth-business" maxlength="160" placeholder="Your business name"></div>' +
    '<div class="field"><label>Product or service</label><input id="growth-product" maxlength="160" placeholder="What are you selling?"></div>' +
    '<div class="field full"><label>Ideal customer</label><input id="growth-audience" maxlength="500" placeholder="e.g. independent online stores selling home goods"></div>' +
    '<div class="field full"><label>Expensive problem they need solved</label><textarea id="growth-problem" rows="2" maxlength="1000" placeholder="e.g. visitors view products but do not complete checkout"></textarea></div>' +
    '<div class="field full"><label>Offer / outcome</label><input id="growth-offer" maxlength="500" placeholder="e.g. Launch a conversion-ready product campaign in one afternoon"></div>' +
    '<div class="field full"><label>Real proof or differentiator (optional)</label><textarea id="growth-proof" rows="2" maxlength="1000" placeholder="A genuine customer quote, case study, demonstration or product detail. Do not invent proof."></textarea></div>' +
    '<div class="field"><label>Call to action</label><input id="growth-cta" maxlength="120" value="See how it works"></div>' +
    '<div class="field"><label>Primary asset focus</label><select id="growth-channel"><option value="omnichannel">Full campaign kit</option><option value="social">Social-first campaign</option><option value="email">Email nurture</option><option value="landing_page">Landing page</option><option value="digital_product">Digital product launch</option></select></div>' +
    '</div><div class="actions"><button class="primary" id="generate-growth">Generate my campaign kit</button><button id="copy-growth" disabled>Copy complete kit</button><button id="save-growth" disabled>Save private draft</button></div><div id="growth-output"></div></div>' +
    '<div class="card span-4"><h3>What your kit includes</h3><p class="small muted">01 · Positioning statement</p><p class="small muted">02 · Landing page headline, subhead and benefits</p><p class="small muted">03 · Three social post drafts</p><p class="small muted">04 · Welcome, education and offer emails</p><p class="small muted">05 · Seven-day launch calendar</p><p class="small muted">06 · Trigger-based follow-up blueprint</p><p class="small muted">07 · Sales and contribution metrics</p><div class="notice">Draft only: nothing is published, sent or charged. Review all claims before use.</div></div>' +
    '<div class="card span-12"><div class="section-head"><h2>Your saved campaign assets</h2><span class="pill">Private to your account</span></div><div id="growth-library" class="small muted">Loading saved drafts…</div></div></div>';

  let currentPack = null;
  let saved = [];
  const output = document.querySelector("#growth-output");
  const copyButton = document.querySelector("#copy-growth");
  const saveButton = document.querySelector("#save-growth");

  function renderPack(pack) {
    output.innerHTML = '<div class="growth-output card"><h3>Campaign kit preview</h3>' +
      '<div class="notice success">Draft generated. Replace placeholders and review before publishing.</div>' +
      '<h4>Positioning</h4><p>' + esc(pack.positioning) + '</p>' +
      '<h4>Landing page</h4><p><b>' + esc(pack.landing.headline) + '</b></p><p>' + esc(pack.landing.subheadline) + '</p><ul>' +
      pack.landing.bullets.map(x => '<li>' + esc(x) + '</li>').join("") + '</ul>' +
      '<h4>Social drafts</h4>' + pack.social.map(x => '<div class="growth-asset"><b>' + esc(x.name) + '</b><p>' + esc(x.copy) + '</p></div>').join("") +
      '<h4>Email sequence</h4>' + pack.emails.map(x => '<div class="growth-asset"><b>' + esc(x.stage) + ' · ' + esc(x.subject) + '</b><p>' + esc(x.body).replaceAll("\\n", "<br>") + '</p></div>').join("") +
      '<h4>Seven-day campaign plan</h4><ul>' + pack.calendar.map(x => '<li><b>' + esc(x.day) + ' · ' + esc(x.theme) + ':</b> ' + esc(x.brief) + '</li>').join("") + '</ul>' +
      '<h4>Follow-up automation blueprint</h4><ol>' + pack.automation.map(x => '<li><b>' + esc(x.wait) + ':</b> ' + esc(x.trigger) + ' — ' + esc(x.step) + '</li>').join("") + '</ol>' +
      '<h4>What to measure</h4><ul>' + pack.metrics.map(x => '<li>' + esc(x) + '</li>').join("") + '</ul>' +
      '<p class="small muted">The automation is a blueprint, not an active connection to your store or email provider.</p></div>';
    copyButton.disabled = false;
    saveButton.disabled = false;
  }

  document.querySelector("#generate-growth").onclick = () => {
    const input = {
      business: document.querySelector("#growth-business").value,
      product: document.querySelector("#growth-product").value,
      audience: document.querySelector("#growth-audience").value,
      problem: document.querySelector("#growth-problem").value,
      offer: document.querySelector("#growth-offer").value,
      proof: document.querySelector("#growth-proof").value,
      cta: document.querySelector("#growth-cta").value,
      channel: document.querySelector("#growth-channel").value
    };
    if ([input.business, input.product, input.audience, input.problem, input.offer].some(x => !String(x).trim())) {
      notice("Complete the business, product, customer, problem and offer fields first.", "error");
      return;
    }
    currentPack = buildGrowthPack(input);
    renderPack(currentPack);
  };

  copyButton.onclick = async () => {
    if (!currentPack) return;
    try {
      await navigator.clipboard.writeText(formatGrowthPack(currentPack));
      notice("Complete campaign kit copied.", "success");
    } catch {
      notice("Clipboard access is unavailable. Select and copy the preview instead.", "error");
    }
  };

  saveButton.onclick = async () => {
    if (!currentPack) return;
    const pack = currentPack;
    const { error } = await db.from("growth_assets").insert({
      user_id: user.id,
      asset_name: pack.product + " campaign kit",
      business_name: pack.business,
      audience: pack.audience,
      primary_problem: pack.problem,
      offer: pack.offer,
      channel: pack.channel,
      content: pack,
      status: "draft"
    });
    if (error) {
      notice("Could not save campaign draft: " + error.message, "error");
      return;
    }
    notice("Campaign kit saved privately to your account.", "success");
    await loadLibrary();
  };

  async function loadLibrary() {
    const box = document.querySelector("#growth-library");
    const { data, error } = await db.from("growth_assets")
      .select("id,asset_name,business_name,channel,status,created_at,content")
      .order("created_at", { ascending: false }).limit(20);
    if (error) {
      box.textContent = "Could not load saved drafts: " + error.message;
      return;
    }
    saved = data || [];
    box.innerHTML = saved.length
      ? '<div class="table-wrap"><table><thead><tr><th>Campaign</th><th>Business</th><th>Focus</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>' +
        saved.map((item, i) => '<tr><td>' + esc(item.asset_name) + '</td><td>' + esc(item.business_name) + '</td><td>' + esc(item.channel) + '</td><td><span class="pill">' + esc(item.status) + '</span></td><td>' + new Date(item.created_at).toLocaleDateString() + '</td><td><button data-growth-load="' + i + '">Open draft</button></td></tr>').join("") +
        '</tbody></table></div>'
      : '<div class="empty">No saved campaign kits yet. Generate your first draft above.</div>';
    box.querySelectorAll("[data-growth-load]").forEach(button => {
      button.onclick = () => {
        const item = saved[Number(button.dataset.growthLoad)];
        if (!item || !item.content) return;
        currentPack = item.content;
        renderPack(currentPack);
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
    });
  }

  await loadLibrary();
}
