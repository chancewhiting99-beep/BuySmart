const app = document.querySelector("#pricing-app");
const status = document.querySelector("#pricing-status");

function render() {
  if (!app) return;
  app.innerHTML = `
    <div class="plans pricing-plans">
      <section class="plan pro">
        <div class="plan-kicker">ONE CLEAR PLAN</div>
        <h2>Pro</h2>
        <p>A complete campaign engine for independent ecommerce businesses.</p>
        <div class="price">$19 <small>USD / month · proposed</small></div>
        <ul>
          <li>25 complete campaign kits each calendar month</li>
          <li>Buyer and offer briefs</li>
          <li>Landing-page, email and social drafts</li>
          <li>Seven-day launch plan and follow-up blueprint</li>
          <li>Private saved campaign drafts</li>
          <li>Margin-safe promotion planner</li>
          <li>Manual Growth Scorecard</li>
          <li>CRM &amp; Leads workspace</li>
        </ul>
        <button type="button" class="subscribe-button primary" disabled aria-disabled="true">Checkout not yet activated</button>
      </section>
    </div>
    <p class="pricing-footnote">A free workspace is available for offer planning, manual scorecards and contribution checks. Pro campaign kits are editable drafts for your review. BUY SMART does not send messages, publish posts, connect a store or guarantee business results. Taxes, if applicable, are calculated by Paddle at checkout.</p>`;
  if (status) status.textContent = "The proposed Pro price is $19 USD per month, pending owner approval. Secure Paddle checkout remains disabled until the Live catalog, webhook and entitlement flow have been independently verified and the owner approves activation.";
}

render();
