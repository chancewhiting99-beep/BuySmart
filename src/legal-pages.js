import terms from "../docs/legal/TERMS_OF_SERVICE_DRAFT.md?raw";
import privacy from "../docs/legal/PRIVACY_POLICY_DRAFT.md?raw";
import refunds from "../docs/legal/CANCELLATION_AND_REFUND_POLICY_DRAFT.md?raw";

const pages = {
  "/legal/terms": { title: "Terms of Service", source: terms },
  "/legal/privacy": { title: "Privacy Policy", source: privacy },
  "/legal/refunds": { title: "Cancellation & Refund Policy", source: refunds },
};

export function isLegalRoute(route) {
  return Object.hasOwn(pages, route);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function markdownToHtml(markdown) {
  const output = [];
  let paragraph = [];
  let listType = null;
  let listItems = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      output.push("<p>" + paragraph.map(inlineMarkdown).join(" ") + "</p>");
      paragraph = [];
    }
  };
  const flushList = () => {
    if (listType) {
      output.push("<" + listType + ">" + listItems.map(item => "<li>" + inlineMarkdown(item) + "</li>").join("") + "</" + listType + ">");
      listType = null;
      listItems = [];
    }
  };

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) { flushParagraph(); flushList(); continue; }
    if (/^---+$/.test(line)) { flushParagraph(); flushList(); output.push("<hr>"); continue; }
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList();
      const level = Math.min(heading[1].length + 1, 5);
      output.push("<h" + level + ">" + inlineMarkdown(heading[2]) + "</h" + level + ">");
      continue;
    }
    const quote = line.match(/^>\s?(.*)$/);
    if (quote) { flushParagraph(); flushList(); output.push("<blockquote>" + inlineMarkdown(quote[1]) + "</blockquote>"); continue; }
    const unordered = line.match(/^[-*]\s+(.+)$/);
    const ordered = line.match(/^\d+\.\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const nextType = unordered ? "ul" : "ol";
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      listItems.push((unordered || ordered)[1]);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph(); flushList();
  return output.join("\n");
}

export function renderLegalPage(root, setRoute) {
  const route = window.location.hash.slice(1) || "/";
  const page = pages[route];
  if (!page) return;
  root.innerHTML = `
    <main class="legal-shell">
      <header class="legal-top">
        <a class="legal-brand" href="#/"> <span class="mark">B</span><span><strong>BUY SMART</strong><small>Campaigns connected to contribution.</small></span></a>
        <button id="legal-back" class="ghost" type="button">← Back to BUY SMART</button>
      </header>
      <section class="legal-warning" role="alert">
        <strong>Draft preview — not effective, not legally approved, and not for customer acceptance.</strong>
        <p>This page is published in the application code for review only. It contains unresolved business details and must not be treated as an active contract, privacy notice, or refund promise.</p>
      </section>
      <article class="legal-document">
        <h1>${page.title}</h1>
        <div class="legal-markdown">${markdownToHtml(page.source)}</div>
      </article>
      <footer class="legal-bottom">
        <span>BUY SMART · Internal policy preview</span>
        <nav aria-label="Other draft policies">
          <a href="#/legal/terms">Terms</a>
          <a href="#/legal/privacy">Privacy</a>
          <a href="#/legal/refunds">Cancellation &amp; refunds</a>
        </nav>
      </footer>
    </main>`;
  root.querySelector("#legal-back").addEventListener("click", () => setRoute("/"));
}
