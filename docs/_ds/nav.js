/**
 * _ds/nav.js — inserts the shared mast + nav + foot into every page.
 * Kept in one place so the design ships from one file, not five.
 *
 * Usage:
 *   Include at the top of <body> in each HTML page.
 *   Set <body data-bio-page="architecture"> to mark the current tab.
 */

(function () {
  const pages = [
    { id: 'index',              href: 'index.html',              label: 'Overview' },
    { id: 'status',             href: 'status.html',             label: 'Status · what is real' },
    { id: 'research',           href: 'research.html',           label: 'Research · protocols + data' },
    { id: 'architecture',       href: 'architecture.html',       label: 'Architecture' },
    { id: 'interactive',        href: 'interactive.html',        label: '⚡ Interactive' },
    { id: 'substrate-finding',  href: 'substrate-finding.html',  label: 'Substrate finding' },
    { id: 'test-discipline',    href: 'test-discipline.html',    label: 'Test discipline' },
    { id: 'landscape',          href: 'landscape.html',          label: 'Landscape' },
    { id: 'glossary',           href: 'glossary.html',           label: 'Glossary' },
  ];

  const current = document.body.dataset.bioPage || '';

  const mastHtml = `
    <header class="bio-mast">
      <div class="bio-mast-inner">
        <a href="index.html">
          <div class="bio-title">BIO <span class="bio-title-accent">·</span> substrate-honest biological computing</div>
          <div class="bio-sub">operated by UnyKorn LLC · bio.unykorn.ai</div>
        </a>
      </div>
    </header>
  `;

  const navHtml = `
    <nav class="bio-nav" aria-label="site sections">
      <div class="bio-nav-inner">
        ${pages.map(p => `
          <a href="${p.href}"${p.id === current ? ' aria-current="page"' : ''}>${p.label}</a>
        `).join('')}
        <a href="https://github.com/FTHTrading/BIO" style="margin-left: auto;" rel="noopener">Source ↗</a>
      </div>
    </nav>
  `;

  const footHtml = `
    <footer class="bio-foot">
      <div class="bio-foot-inner">
        <div>
          <div>© 2026 <strong>UnyKorn LLC</strong> · All rights reserved</div>
          <small>Hosted at <strong>bio.unykorn.ai</strong> · Hosted under FTHTrading GitHub organization.</small>
        </div>
        <div style="text-align: right;">
          <div>
            <a href="https://bio.unykorn.ai">bio.unykorn.ai</a>
            &nbsp;·&nbsp;
            <a href="https://github.com/FTHTrading/BIO">github.com/FTHTrading/BIO</a>
            &nbsp;·&nbsp;
            <a href="https://github.com/FTHTrading/BIO/issues">Issues</a>
          </div>
          <small>Not investment material · Not a solicitation · Not a claim about any counterparty</small>
        </div>
      </div>
    </footer>
  `;

  // Insert mast + nav at the top of body, foot at the bottom.
  document.body.insertAdjacentHTML('afterbegin', mastHtml + navHtml);
  document.body.insertAdjacentHTML('beforeend', footHtml);
})();
