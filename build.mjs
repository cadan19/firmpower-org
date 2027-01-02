import fs from "node:fs";
import path from "node:path";

const SITE_MODE = (process.env.SITE_MODE || "hub").toLowerCase(); // 'hub' | 'aipi' | 'bess'
const DIST_DIR = path.join(process.cwd(), "dist");

const SITE_CFG = {
  hub: {
    siteCode: "all",
    domain: "https://firmpower.org",
    brand: "Firm Power",
    tagline: "The Global Benchmark Suite for AI Power Infrastructure, Utility BESS & Grid Queues",
    title: "Firm Power | AI Power, Utility BESS & Grid Queues — SHA-256 & RFC 3161 Attested",
    desc: "Independent institutional suite coordinating aipowerindex.energy, bess.report, and gridqueue.org — SHA-256 & RFC 3161 cryptographically attested ledgers separating physical energization, utility-scale BESS duration, and Tier-1 grid interconnection capacity from raw queue hype, plus Due Diligence & Audit Briefs.",
    accent: "#0F5C6E",
    accentDark: "#0A4351",
    bg: "#F4F7FA",
    nav: [
      { label: "Suite Hub", href: "/" },
      { label: "AI Power Index", href: "https://aipowerindex.energy/" },
      { label: "BESS Report", href: "https://bess.report/" },
      { label: "Grid Queue", href: "https://gridqueue.org/" },
      { label: "Audit Briefs", href: "#briefs" },
      { label: "Inquiries & NDA", href: "#inquiry" },
      { label: "Verify Offline", href: "https://github.com/cadan19/firmpower-verify" },
    ],
  },
  aipi: {
    siteCode: "aipi",
    domain: "https://aipowerindex.energy",
    brand: "AI Power Index",
    tagline: "Global Firm Power Ledger for AI Data Centers (2027–2035)",
    title: "AI Power Index | Global Firm Power Ledger for AI Data Centers (2027–2035)",
    desc: "Independent public ledger tracking verified physical firm power, interconnection queues, nuclear/geothermal/CCGT capacity, hardware locks, and RFC 3161 timestamped COD slippage for AI infrastructure (2027–2035).",
    accent: "#0284C7",
    accentDark: "#0369A1",
    bg: "#F8FAFC",
    nav: [
      { label: "Map & Ledger", href: "#ledger" },
      { label: "FirmPower Hub", href: "https://firmpower.org/" },
      { label: "BESS Report", href: "https://bess.report/" },
      { label: "Grid Queue", href: "https://gridqueue.org/" },
      { label: "Inquiries & NDA", href: "#inquiry" },
      { label: "RSS Feed", href: "/feed.xml" },
      { label: "Verify Offline", href: "https://github.com/cadan19/firmpower-verify" },
    ],
  },
  bess: {
    siteCode: "bess",
    domain: "https://bess.report",
    brand: "BESS.REPORT",
    tagline: "2027–2035 Global Battery Storage Attrition & Grid Interconnection Ledger",
    title: "BESS.REPORT | 2027–2035 Global Battery Storage Attrition & Grid Interconnection Ledger",
    desc: "2027–2035 institutional benchmark ledger tracking utility-scale BESS project attrition, MW/MWh duration, UK NESO TEC, US EIA-860M, ERCOT, CAISO, MISO, SPP, and RFC 3161 timestamped COD slippage.",
    accent: "#0284C7",
    accentDark: "#0369A1",
    bg: "#F8FAFC",
    nav: [
      { label: "Map & Ledger", href: "#ledger" },
      { label: "FirmPower Hub", href: "https://firmpower.org/" },
      { label: "AI Power Index", href: "https://aipowerindex.energy/" },
      { label: "Grid Queue", href: "https://gridqueue.org/" },
      { label: "Inquiries & NDA", href: "#inquiry" },
      { label: "RSS Feed", href: "/feed.xml" },
      { label: "Verify Offline", href: "https://github.com/cadan19/firmpower-verify" },
    ],
  },
};

const cfg = SITE_CFG[SITE_MODE] || SITE_CFG.hub;
const API_BASE = (process.env.FP_PUBLIC_API_BASE || cfg.domain).replace(/\/+$/, "");
const BUILD_FALLBACK_ORIGIN = (process.env.FP_BUILD_ORIGIN || "").replace(/\/+$/, "");

function escHtml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escXml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function slugify(s) {
  const clean = String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return clean || "global";
}

function marketSlugFor(asset) {
  const m = String(asset.market_iso || "global").toLowerCase();
  if (m.includes("uk-neso") || m.includes("neso")) return "uk-neso";
  if (m.includes("ercot")) return "ercot";
  if (m.includes("pjm")) return "pjm";
  if (m.includes("caiso")) return "caiso";
  if (m.includes("miso")) return "miso";
  if (m.includes("spp")) return "spp";
  if (m.includes("iso-ne")) return "iso-ne";
  if (m.includes("nyiso")) return "nyiso";
  if (m.includes("nem") || m.includes("australia")) return "australia";
  return slugify(m).slice(0, 32);
}

function assetSlugFor(asset) {
  const keySlug = slugify(String(asset.asset_key || "").replace(/^(aipi|bess):/, ""));
  const nameSlug = slugify(asset.asset_name || "").slice(0, 48);
  return nameSlug ? `${nameSlug}-${keySlug.slice(-12)}` : keySlug;
}

function assetPathFor(asset) {
  return `/p/${marketSlugFor(asset)}/${assetSlugFor(asset)}/`;
}

function fmtMw(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return "TBD";
  return n >= 1000 ? `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })} MW` : `${n.toFixed(n % 1 === 0 ? 0 : 1)} MW`;
}

function badgePill(text, tone = "neutral") {
  const styles = {
    ok: "background:#DCFCE7;color:#166534;border:1px solid #BBF7D0;",
    warn: "background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;",
    danger: "background:#FEE2E2;color:#991B1B;border:1px solid #FECACA;",
    info: "background:#E0F2FE;color:#075985;border:1px solid #BAE6FD;",
    neutral: "background:#F1F5F9;color:#334155;border:1px solid #E2E8F0;",
  };
  return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;white-space:nowrap;${styles[tone] || styles.neutral}">${escHtml(text)}</span>`;
}

function slippageTone(flag) {
  const f = String(flag || "").toUpperCase();
  if (f.includes("CANCEL") || f.includes("12M")) return "danger";
  if (f.includes("SLIPPED") || f.includes("DELAY")) return "warn";
  return "ok";
}

function realityTone(val) {
  const r = String(val || "").toUpperCase();
  if (r.includes("UNDER_CONSTRUCTION") || r.includes("BINDING") || r.includes("TEC_EXECUTED") || r.includes("IA_SIGNED")) return "ok";
  if (r.includes("PERMITTED") || r.includes("PPA")) return "info";
  return "neutral";
}

function isCrossDomainHref(href) {
  if (!/^https?:\/\//i.test(String(href || ""))) return false;
  try {
    return new URL(href).origin !== new URL(cfg.domain).origin;
  } catch {
    return false;
  }
}

function extAttrs(href) {
  return isCrossDomainHref(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
}

function extIcon(href) {
  return isCrossDomainHref(href) ? '<span class="ext-icon" aria-hidden="true">&#8599;</span>' : "";
}

function renderAnchor(href, labelHtml, extra = "") {
  const clsAttr = extra ? ` ${extra}` : "";
  return `<a href="${escHtml(href)}"${extAttrs(href)}${clsAttr}>${labelHtml}${extIcon(href)}</a>`;
}

const MARKET_CENTROIDS = [
  ["uk-neso", [53.5, -1.8]], ["neso", [53.5, -1.8]], ["united kingdom", [53.5, -1.8]],
  ["ercot", [31.2, -99.2]], ["texas", [31.2, -99.2]],
  ["pjm", [40.3, -77.5]], ["pennsylvania", [40.8, -77.8]],
  ["caiso", [36.7, -119.5]], ["california", [36.7, -119.5]],
  ["miso", [41.8, -90.5]], ["louisiana", [31.1, -91.8]], ["iowa", [42.0, -93.6]], ["michigan", [44.3, -85.6]], ["illinois", [40.0, -89.2]],
  ["spp", [36.8, -97.5]], ["iso-ne", [42.4, -71.8]], ["nyiso", [42.9, -75.5]],
  ["wecc", [39.5, -114.5]], ["nevada", [39.0, -116.8]], ["utah", [39.3, -111.7]], ["new mexico", [34.5, -106.0]],
  ["germany", [51.2, 10.4]], ["italy", [42.5, 12.5]], ["spain", [40.4, -3.7]], ["ree", [40.4, -3.7]],
  ["poland", [52.1, 19.1]], ["romania", [45.9, 24.9]], ["finland", [61.9, 25.7]], ["greece", [39.1, 22.9]],
  ["australia", [-26.0, 134.5]], ["nem", [-28.5, 145.0]], ["chile", [-24.5, -69.5]],
  ["south africa", [-29.0, 24.0]], ["kenya", [-0.9, 36.3]], ["japan", [36.2, 138.3]],
  ["singapore", [1.35, 103.8]], ["mexico", [23.6, -102.5]], ["india", [21.1, 78.9]], ["china", [35.8, 104.1]],
  ["united states", [39.5, -98.3]], ["global", [24.0, 12.0]],
];

function coordsForAsset(a, idx) {
  const m = String(a.market_iso || "").toLowerCase();
  let base = [24.0, 12.0];
  for (const [k, pt] of MARKET_CENTROIDS) {
    if (m === k || m.includes(k)) { base = pt; break; }
  }
  if (m === "it") base = [42.5, 12.5];
  if (m === "es") base = [40.4, -3.7];
  if (m === "pl") base = [52.1, 19.1];
  if (m === "ro") base = [45.9, 24.9];
  if (m === "fi") base = [61.9, 25.7];
  // Deterministic spiral jitter so co-located ISO assets remain clickable on the map
  const angle = (idx * 2.399963) % (Math.PI * 2);
  const rad = 0.35 + ((idx % 7) * 0.28);
  return [Number((base[0] + Math.sin(angle) * rad).toFixed(3)), Number((base[1] + Math.cos(angle) * rad).toFixed(3))];
}

function sharedCss() {
  return `
:root{--navy:#0B132B;--navy-light:#162244;--accent:${cfg.accent};--accent-dark:${cfg.accentDark};--bg:${cfg.bg};--card:#FFFFFF;--ink:#0F172A;--muted:#64748B;--border:#E2E8F0;}
*{box-sizing:border-box}
body{margin:0;overflow-x:hidden;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.58}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
.topbar{background:var(--navy);color:#fff;border-bottom:1px solid rgba(255,255,255,.08)}
.wrap{max-width:1240px;margin:0 auto;padding:0 20px}
.nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:15px 0}
.brand{font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#fff;display:flex;align-items:center;gap:10px}
.brand-dot{width:10px;height:10px;border-radius:50%;background:var(--accent);display:inline-block}
.nav-links{display:flex;gap:18px;flex-wrap:wrap;font-size:14px}
.nav-links a{color:#CBD5E1;font-weight:500}.nav-links a:hover{color:#fff}
.ticker-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#10B981;flex-shrink:0}
.ticker-dot.warn{background:#F59E0B}.ticker-dot.danger{background:#EF4444}
.map-shell{border:1px solid #1e293b;border-radius:10px;overflow:hidden;background:#090e17;box-shadow:0 4px 18px rgba(9,14,23,.18)}
.fp-desk-ticker{display:flex;align-items:stretch;background:#070d16;border-top:1px solid #1e293b;overflow:hidden;position:relative;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;color:#cbd5e1}
.fp-desk-badge{position:relative;z-index:2;display:flex;align-items:center;gap:7px;padding:10px 14px;background:#0f192b;color:#2dd4bf;border-right:1px solid #334155;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;flex-shrink:0}
.fp-desk-dot{width:7px;height:7px;border-radius:50%;background:#2dd4bf;box-shadow:0 0 8px rgba(45,212,191,.75);animation:fp-pulse 2.2s ease-in-out infinite}
.fp-desk-viewport{flex:1;min-width:0;overflow:hidden;display:flex;align-items:center;padding:8px 0;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 18px,#000 calc(100% - 28px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 18px,#000 calc(100% - 28px),transparent 100%)}
.fp-desk-track{display:flex;width:max-content;will-change:transform;animation:fp-desk-scroll var(--fp-ticker-dur,100s) linear infinite}
.fp-desk-group{display:flex;align-items:center;gap:22px;padding-left:16px;padding-right:10px;white-space:nowrap;flex-shrink:0}
.fp-desk-ticker:hover .fp-desk-track,.fp-desk-ticker:focus-within .fp-desk-track{animation-play-state:paused}
.fp-desk-item{appearance:none;background:transparent;border:none;padding:3px 7px;border-radius:4px;font:inherit;color:#cbd5e1;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;transition:background .15s,color .15s}
.fp-desk-item:hover,.fp-desk-item:focus-visible{background:rgba(45,212,191,.14);color:#fff;outline:1px solid rgba(45,212,191,.45)}
.fp-desk-item strong{color:#f1f5f9}
.fp-desk-sep{color:#334155}
@keyframes fp-desk-scroll{0%{transform:translate3d(0,0,0)}100%{transform:translate3d(-50%,0,0)}}
@keyframes fp-pulse{0%,100%{opacity:1}50%{opacity:.45}}
@media (prefers-reduced-motion:reduce){.fp-desk-track{animation:none !important}.fp-desk-viewport{overflow-x:auto;-webkit-mask-image:none;mask-image:none}.fp-desk-dot{animation:none}}
tr.row-highlight td{background:#ecfeff !important;box-shadow:inset 0 2px 0 #0d9488,inset 0 -2px 0 #0d9488;transition:background .3s ease}
.hero{background:linear-gradient(135deg,var(--navy) 0%,var(--navy-light) 100%);color:#fff;padding:42px 0 36px}
.hero h1{margin:0 0 12px;font-size:clamp(26px,3.6vw,38px);line-height:1.18;letter-spacing:-0.02em}
.hero p{margin:0;max-width:860px;color:#CBD5E1;font-size:16px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-top:24px}
.kpi{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:14px 16px}
.kpi .label{font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:#94A3B8}
.kpi .val{font-size:24px;font-weight:800;margin-top:4px;color:#fff}
.kpi .sub{font-size:12px;color:#94A3B8;margin-top:2px}
main{padding:28px 0 56px}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:22px;margin-bottom:20px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.outlet-card{border-top:4px solid var(--accent);display:flex;flex-direction:column;justify-content:space-between}
.outlet-card.bess{border-top-color:#0F5C6E}
.outlet-card.grid{border-top-color:#10B981}
.btn{display:inline-block;background:var(--accent);color:#fff;padding:9px 16px;border-radius:8px;font-size:14px;font-weight:600;border:none;cursor:pointer}
.btn:hover{background:var(--accent-dark);text-decoration:none}
.btn-outline{background:#fff;color:var(--accent);border:1px solid var(--accent)}
.btn-outline:hover{background:#F0F9FF}
.controls{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px;align-items:center}
.controls input,.controls select{padding:9px 12px;border:1px solid var(--border);border-radius:8px;font-size:14px;background:#fff;color:var(--ink)}
.controls input{flex:1;min-width:220px}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{text-align:left;padding:10px;border-bottom:2px solid var(--border);color:var(--muted);font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
td{padding:11px 10px;border-bottom:1px solid var(--border);vertical-align:top}
tr:hover td{background:#F8FAFC}
tr.extra-row{display:none}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}
.grid-3{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:18px}
.faq-item{border-top:1px solid var(--border);padding:14px 0}.faq-item:first-child{border-top:none;padding-top:0}
.faq-item h3{margin:0 0 6px;font-size:15.5px;color:var(--navy)}
.faq-item p{margin:0;color:#334155;font-size:14px}
.form-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:12px}
.form-grid input,textarea,.inquiry-select{width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:8px;font:inherit;font-size:14px;background:#fff;color:var(--ink)}
.field-label{display:block;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#334155;margin:0 0 6px}
.business-notice{background:#f0fdfa;border:1px solid #99f6e4;border-left:4px solid #0f766e;border-radius:8px;padding:10px 12px;font-size:12.5px;color:#115e59;margin-bottom:12px;line-height:1.5}
.desk-callout{display:inline-flex;align-items:center;gap:6px;background:#F8FAFC;border:1px solid var(--border);border-radius:8px;padding:7px 12px;font-size:13px;color:#334155;margin-bottom:14px;flex-wrap:wrap}
.desk-callout a{font-weight:700}
.ext-icon{display:inline-block;margin-left:3px;font-size:.88em;opacity:.82}
pre{background:#0F172A;color:#E2E8F0;padding:14px;border-radius:8px;overflow-x:auto;font-size:12.5px;line-height:1.5}
.legal-box{background:#F8FAFC;border:1px solid var(--border);border-radius:10px;padding:18px 20px;font-size:12.5px;color:#475569;line-height:1.6}
.legal-box h2{font-size:14px;color:var(--navy);margin:0 0 8px}
#fp-map,#fp-map.leaflet-container,.leaflet-container{background:#090e17}
#fp-map{height:400px;width:100%}
.leaflet-control-zoom{border:1px solid #1e293b !important;box-shadow:0 2px 8px rgba(0,0,0,.45) !important;border-radius:8px;overflow:hidden}
.leaflet-control-zoom a{background:#0d1520 !important;color:#e2e8f0 !important;border-bottom:1px solid #1e293b !important}
.leaflet-control-zoom a:hover{background:#162235 !important;color:#fff !important}
.leaflet-control-zoom a:last-child{border-bottom:none !important}
.leaflet-control-attribution{background:rgba(13,21,32,.88) !important;color:#94a3b8 !important;border-top:1px solid #1e293b;border-left:1px solid #1e293b;font-size:11px;padding:2px 6px !important}
.leaflet-control-attribution a{color:#cbd5e1 !important}
.leaflet-popup-content-wrapper,.leaflet-popup-tip{background:#0d1520 !important;color:#e2e8f0 !important;border:1px solid #1e293b;box-shadow:0 8px 24px rgba(0,0,0,.55)}
.leaflet-popup-content a{color:#38bdf8;font-weight:600}
.fp-osm-dark{filter:invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%)}
@media (max-width:640px){.wrap{padding:0 14px}#fp-map{height:300px}.card{padding:16px}.fp-desk-badge{padding:8px 10px;font-size:10px;letter-spacing:.05em}.fp-desk-ticker{font-size:11px}}
.footer{border-top:1px solid var(--border);padding:26px 0;color:var(--muted);font-size:13px;background:#fff}
.footer-flex{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
.hp{position:absolute;left:-9999px;opacity:0}
`;
}

function inquirySectionHtml() {
  const siteLabel = SITE_MODE === "bess" ? "BESS.REPORT (BESS)" : (SITE_MODE === "aipi" ? "AI Power Index (AIPI)" : "Firm Power Hub");
  const siteCodeVal = SITE_MODE === "hub" ? "hub" : cfg.siteCode;
  return `
    <section class="card" id="inquiry" aria-label="Client, auditor, M&amp;A and grid-queue source inquiry form">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Client, Auditor &amp; M&amp;A Desk &middot; ${escHtml(siteLabel)}</div>
      <h2 style="margin:0 0 8px;font-size:20px;">Inquiries, Data Room Access &amp; Source Suggestions</h2>
      <p style="margin:0 0 12px;color:var(--muted);font-size:14px;">Select an inquiry type below so institutional, NDA Data Room, and audit requests are routed cleanly apart from anonymous grid-queue source suggestions.</p>
      <div class="desk-callout">
        <span>Direct client, auditor &amp; M&amp;A desk:</span>
        <a href="mailto:info@firmpower.org">info@firmpower.org</a>
      </div>
      <form id="fpFeedback" data-site-code="${escHtml(siteCodeVal)}">
        <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off"/>
        <div style="margin-bottom:12px;">
          <label class="field-label" for="inquiryType">Inquiry Type / Subject</label>
          <select id="inquiryType" name="inquiry_type" class="inquiry-select" required>
            <option value="institutional_data_access">1. Institutional / Enterprise Data Access (API &amp; Time-Series)</option>
            <option value="ma_data_room_nda">2. M&amp;A Data Room &amp; NDA Vault Inspection</option>
            <option value="auditor_verification">3. Auditor / Verification Inquiry</option>
            <option value="suggest_grid_source">4. Suggest Official Grid-Queue / Asset Source (AIPI / BESS)</option>
            <option value="technical_correction">5. Report Broken Link / Technical Correction</option>
          </select>
        </div>

        <div id="businessFields">
          <div class="business-notice">
            <strong>Zero-Tracking Privacy Notice:</strong> Business email and organization are used <em>solely</em> to process your NDA, verification, or Data Room access request, in full compliance with our zero-tracking GDPR / AVG policy.
          </div>
          <div class="form-grid">
            <div>
              <label class="field-label" for="bizEmail">Business Email Address *</label>
              <input id="bizEmail" type="email" name="email" placeholder="name@organization.com" required/>
            </div>
            <div>
              <label class="field-label" for="bizOrg">Organization *</label>
              <input id="bizOrg" type="text" name="organization" placeholder="Company, lender, or auditor" required/>
            </div>
            <div>
              <label class="field-label" for="bizName">Name (optional)</label>
              <input id="bizName" type="text" name="name" placeholder="Full name or role"/>
            </div>
          </div>
        </div>

        <div id="publicFields" style="display:none;">
          <div class="form-grid">
            <div>
              <label class="field-label" for="pubUrl">Official Filing / Source URL (optional)</label>
              <input id="pubUrl" type="url" name="ref_url" placeholder="https://..."/>
            </div>
            <div>
              <label class="field-label" for="pubEmail">Reply Email (optional &mdash; stays anonymous if blank)</label>
              <input id="pubEmail" type="email" name="optional_email" placeholder="Optional reply email"/>
            </div>
          </div>
        </div>

        <div style="margin-bottom:4px;">
          <label class="field-label" for="inqMsg">Details / Message *</label>
          <textarea id="inqMsg" name="message" rows="4" required placeholder="Describe your data access scope, NDA/Data Room inquiry, audit reference, or official &ge; 100 MW filing URL..."></textarea>
        </div>
        <div style="margin-top:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
          <button type="submit" class="btn">Submit Securely</button>
          <span id="fbStatus" style="font-size:13.5px;color:var(--muted);" role="status" aria-live="polite"></span>
        </div>
      </form>
    </section>`;
}

function inquiryScriptHtml() {
  return `
  <script>
    (function(){
      var form = document.getElementById('fpFeedback');
      var sel = document.getElementById('inquiryType');
      var bizBox = document.getElementById('businessFields');
      var pubBox = document.getElementById('publicFields');
      var bizEmail = document.getElementById('bizEmail');
      var bizOrg = document.getElementById('bizOrg');
      var st = document.getElementById('fbStatus');
      if (!form || !sel) return;
      var BIZ_TYPES = { institutional_data_access: true, ma_data_room_nda: true, auditor_verification: true };
      function syncFields(){
        var isBiz = Boolean(BIZ_TYPES[sel.value]);
        if (bizBox) bizBox.style.display = isBiz ? '' : 'none';
        if (pubBox) pubBox.style.display = isBiz ? 'none' : '';
        if (bizEmail) bizEmail.required = isBiz;
        if (bizOrg) bizOrg.required = isBiz;
      }
      sel.addEventListener('change', syncFields);
      syncFields();

      form.addEventListener('submit', async function(e){
        e.preventDefault();
        if (st) { st.style.color = '#64748B'; st.textContent = 'Sending securely...'; }
        var fd = new FormData(form);
        var typeVal = String(fd.get('inquiry_type') || 'institutional_data_access');
        var isBiz = Boolean(BIZ_TYPES[typeVal]);
        var payload = {
          inquiry_type: typeVal,
          site_code: form.getAttribute('data-site-code') || 'hub',
          email: String(isBiz ? (fd.get('email') || '') : (fd.get('optional_email') || '')).trim(),
          organization: String(isBiz ? (fd.get('organization') || '') : '').trim(),
          name: String(isBiz ? (fd.get('name') || '') : '').trim(),
          url: String(!isBiz ? (fd.get('ref_url') || '') : '').trim() || window.location.href,
          message: String(fd.get('message') || '').trim(),
          website: String(fd.get('website') || '')
        };
        try {
          var res = await fetch('/api/v1/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
          var j = await res.json().catch(function(){ return {}; });
          if (res.ok && j.ok !== false) {
            if (st) { st.style.color = '#166534'; st.textContent = 'Thank you — received securely by info@firmpower.org.'; }
            form.reset();
            syncFields();
          } else {
            if (st) { st.style.color = '#991B1B'; st.textContent = j.error || 'Could not submit. Please email info@firmpower.org.'; }
          }
        } catch (err) {
          if (st) { st.style.color = '#991B1B'; st.textContent = 'Network error. Please email info@firmpower.org.'; }
        }
      });
    })();
  </script>`;
}

function legalDisclaimerHtml() {
  return `
    <div class="legal-box" id="legal">
      <h2>Legal Notice, Methodological Scope &amp; GDPR Zero-Tracking Declaration</h2>
      <p style="margin:0 0 8px;"><strong>Informational &amp; Digest-Only Boundary:</strong> Firm Power Suite (<code>firmpower.org</code>, <code>aipowerindex.energy</code>, <code>bess.report</code>, <code>gridqueue.org</code>) publishes factual, timestamped attestations derived from official public grid-interconnection registers and public corporate/regulatory filings. Content does <em>not</em> constitute investment, financial, legal, engineering, or regulatory compliance advice.</p>
      <p style="margin:0 0 8px;"><strong>M&amp;A Data Scope &amp; Private Vault:</strong> Public <code>/api/v1/evidence.json</code> endpoints expose the <em>most recent attestation + RFC 3161 DER proof</em> only (<code>public_scope: latest_attestation_only</code>). Full multi-year append-only hash-chain time series and raw NDA-only Private Vault archives are strictly confidential and reserved for institutional/M&amp;A licensing.</p>
      <p style="margin:0;"><strong>GDPR Zero-Tracking:</strong> Interactive asset maps on outlet pages load static <strong>Esri World Dark Gray</strong> basemap tiles (<code>server.arcgisonline.com</code>) with an automatic <strong>OpenStreetMap</strong> (<code>tile.openstreetmap.org</code>) fallback purely for static geographic display. This website sets <strong>no cookies</strong>, loads <strong>no third-party advertising or analytics trackers</strong>, and performs zero cross-site profiling. Optional inquiry or NDA submissions are processed solely to respond to the request (commercial, auditor, M&amp;A &amp; GDPR / AVG contact: <a href="mailto:info@firmpower.org">info@firmpower.org</a>).</p>
    </div>`;
}

function renderShell({ title, description, canonicalPath, jsonLd, extraHead = "", bodyHtml }) {
  const canonicalUrl = `${cfg.domain}${canonicalPath}`;
  const navHtml = cfg.nav.map((n) => renderAnchor(n.href, escHtml(n.label))).join("");
  const suiteLinks = [
    renderAnchor(SITE_MODE === "hub" ? "/" : "https://firmpower.org/", "firmpower.org"),
    renderAnchor(SITE_MODE === "aipi" ? "/" : "https://aipowerindex.energy/", "aipowerindex.energy"),
    renderAnchor(SITE_MODE === "bess" ? "/" : "https://bess.report/", "bess.report"),
    renderAnchor("https://gridqueue.org/", "gridqueue.org"),
  ].join(" &middot; ");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}"/>
  <link rel="canonical" href="${escHtml(canonicalUrl)}"/>
  <meta property="og:type" content="website"/>
  <meta property="og:site_name" content="${escHtml(cfg.brand)}"/>
  <meta property="og:title" content="${escHtml(title)}"/>
  <meta property="og:description" content="${escHtml(description)}"/>
  <meta property="og:url" content="${escHtml(canonicalUrl)}"/>
  <meta name="twitter:card" content="summary"/>
  <meta name="twitter:title" content="${escHtml(title)}"/>
  <meta name="twitter:description" content="${escHtml(description)}"/>
  <link rel="alternate" type="application/rss+xml" title="${escHtml(cfg.brand)} Attestations RSS" href="${escHtml(cfg.domain)}/feed.xml"/>
  ${extraHead}
  <style>${sharedCss()}</style>
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
</head>
<body>
  <header class="topbar">
    <div class="wrap nav">
      <a class="brand" href="/"><span class="brand-dot"></span>${escHtml(cfg.brand)}</a>
      <nav class="nav-links">${navHtml}</nav>
    </div>
  </header>
  ${bodyHtml}
  <footer class="footer">
    <div class="wrap footer-flex">
      <div>&copy; 2026 Firm Power Suite (${suiteLinks}) &middot; Contact: <a href="mailto:info@firmpower.org">info@firmpower.org</a>.</div>
      <div>
        <a href="/llms.txt">llms.txt</a> &middot;
        <a href="/openapi.json">OpenAPI</a> &middot;
        <a href="/feed.xml">RSS</a> &middot;
        <a href="/sitemap.xml">Sitemap</a> &middot;
        ${renderAnchor("https://github.com/cadan19/firmpower-verify", "Verify Offline")}
      </div>
    </div>
  </footer>
</body>
</html>`;
}

function renderAssetPage(asset) {
  const pagePath = assetPathFor(asset);
  const evUrl = `${API_BASE}/api/v1/evidence.json?key=${encodeURIComponent(asset.asset_key)}`;
  const badgeUrl = `${API_BASE}/api/v1/badge.svg?key=${encodeURIComponent(asset.asset_key)}`;
  const mwText = fmtMw(asset.capacity_mw);
  const title = `${asset.asset_name} (${asset.market_iso}, ${mwText}) — Cryptographic Evidence | ${cfg.brand}`;
  const desc = `Verified physical grid-queue & milestone attestation for ${asset.asset_name} (${mwText}, ${asset.market_iso}). Status: ${asset.status_label || "Verified"}, COD: ${asset.expected_cod_window || "TBD"}, Reality: ${asset.contract_reality}, RFC 3161 SHA-256 hash chain.`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    license: "https://creativecommons.org/licenses/by/4.0/",
    name: `${asset.asset_name} — Firm Power Cryptographic Attestation`,
    description: desc,
    url: `${cfg.domain}${pagePath}`,
    identifier: asset.asset_key,
    dateModified: asset.observed_utc,
    creator: { "@type": "Organization", name: "Firm Power Suite", url: "https://firmpower.org" },
    distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: evUrl }],
    variableMeasured: [
      { "@type": "PropertyValue", name: "capacity_mw", value: asset.capacity_mw },
      { "@type": "PropertyValue", name: "market_iso", value: asset.market_iso },
      { "@type": "PropertyValue", name: "cod_slippage_flag", value: asset.cod_slippage_flag },
      { "@type": "PropertyValue", name: "contract_reality", value: asset.contract_reality },
      { "@type": "PropertyValue", name: "norm_sha256", value: asset.norm_sha256 },
      { "@type": "PropertyValue", name: "row_hash", value: asset.row_hash },
    ],
  };

  const bodyHtml = `
  <section class="hero">
    <div class="wrap">
      <div style="font-size:13px;color:#94A3B8;margin-bottom:8px;"><a href="/" style="color:#CBD5E1;">&larr; Back to ${escHtml(cfg.brand)} Ledger</a> &middot; ${escHtml(asset.market_iso)} &middot; <span class="mono">${escHtml(asset.asset_key)}</span></div>
      <h1>${escHtml(asset.asset_name)}</h1>
      <p>${escHtml(mwText)} &middot; ${escHtml(asset.market_iso)} &middot; Source: <strong>${escHtml(asset.source_type)}</strong> &middot; Expected COD: <strong>${escHtml(asset.expected_cod_window || "TBD")}</strong></p>
      <div style="margin-top:16px;display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
        <img src="${escHtml(badgeUrl)}" alt="${escHtml(asset.asset_name)} RFC 3161 Badge" height="24"/>
        <a href="${escHtml(evUrl)}" class="btn">Download Latest JSON Proof</a>
      </div>
    </div>
  </section>
  <main class="wrap">
    <div class="grid-2">
      <div class="card">
        <h2 style="margin-top:0;font-size:18px;">Physical &amp; Queue Reality Dossier</h2>
        <table><tbody>
          <tr><th>Asset Key</th><td class="mono">${escHtml(asset.asset_key)}</td></tr>
          <tr><th>Market / ISO</th><td><strong>${escHtml(asset.market_iso)}</strong></td></tr>
          <tr><th>Capacity (MW / MWh)</th><td>${escHtml(mwText)}${asset.capacity_mwh ? ` / ${escHtml(asset.capacity_mwh)} MWh` : ""}</td></tr>
          <tr><th>Contract Reality</th><td>${badgePill(asset.contract_reality || "Verified", realityTone(asset.contract_reality))}</td></tr>
          <tr><th>COD Slippage Flag</th><td>${badgePill(asset.cod_slippage_flag || "ON_TRACK", slippageTone(asset.cod_slippage_flag))}</td></tr>
          <tr><th>Initial &rarr; Expected COD</th><td>${escHtml(asset.initial_cod_window || "TBD")} &rarr; <strong>${escHtml(asset.expected_cod_window || "TBD")}</strong></td></tr>
          <tr><th>Queue / Milestone Stage</th><td>${escHtml(asset.queue_stage || asset.status_label || "Verified")}</td></tr>
          <tr><th>Primary Filing / Source</th><td>${asset.source_url ? `<a href="${escHtml(asset.source_url)}" rel="noopener noreferrer" target="_blank">${escHtml(asset.source_type)}</a>` : escHtml(asset.source_type)}</td></tr>
        </tbody></table>
      </div>
      <div class="card">
        <h2 style="margin-top:0;font-size:18px;">Cryptographic Proof &amp; RFC 3161 Attestation</h2>
        <table><tbody>
          <tr><th>Snapshot Ref</th><td class="mono">${escHtml(asset.snapshot_ref)}</td></tr>
          <tr><th>Observed (UTC)</th><td class="mono">${escHtml(asset.observed_utc)}</td></tr>
          <tr><th>Normalized SHA-256</th><td class="mono" style="word-break:break-all;">${escHtml(asset.norm_sha256)}</td></tr>
          <tr><th>Raw Snapshot SHA-256</th><td class="mono" style="word-break:break-all;">${escHtml(asset.raw_sha256 || "n/a")}</td></tr>
          <tr><th>Chain Row Hash</th><td class="mono" style="word-break:break-all;">${escHtml(asset.row_hash)}</td></tr>
          <tr><th>Previous Hash</th><td class="mono" style="word-break:break-all;">${escHtml(asset.prev_hash)}</td></tr>
          <tr><th>RFC 3161 TSA</th><td>${badgePill(asset.tsa_verified ? `VERIFIED (${asset.tsa_provider || "freetsa"})` : "PENDING", asset.tsa_verified ? "ok" : "warn")}</td></tr>
          <tr><th>Private Evidence Vault</th><td>${asset.has_vault_copy ? "Archived (NDA-only raw snapshot)" : "Hash-only"}</td></tr>
        </tbody></table>
      </div>
    </div>
    <div class="card">
      <h2 style="margin-top:0;font-size:18px;">Offline Verification &amp; Embeddable Badge</h2>
      <p style="color:var(--muted);font-size:14px;margin-top:0;">Public Evidence Packs return the <em>latest attestation + RFC 3161 DER token</em> only. Full multi-year history is reserved for institutional/M&amp;A licensing. Verify offline via MIT-licensed ${renderAnchor("https://github.com/cadan19/firmpower-verify", "cadan19/firmpower-verify")}:</p>
      <pre>${escHtml(`python3 firmpower_verify.py --url "${evUrl}"`)}</pre>
      <pre>${escHtml(`[![${cfg.brand} Verified](${badgeUrl})](${cfg.domain}${pagePath})`)}</pre>
    </div>
    ${legalDisclaimerHtml()}
  </main>`;

  return renderShell({ title, description: desc, canonicalPath: pagePath, jsonLd, bodyHtml });
}

function renderHubHomePage(latest) {
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  const ci = latest.chain_integrity || {};
  const totalGw = (Number(latest.total_mw || 0) / 1000).toFixed(1);
  const aipiAssets = assets.filter((a) => a.site_code === "aipi");
  const bessAssets = assets.filter((a) => a.site_code === "bess");
  const aipiGw = (aipiAssets.reduce((s, a) => s + Number(a.capacity_mw || 0), 0) / 1000).toFixed(1);
  const bessGw = (bessAssets.reduce((s, a) => s + Number(a.capacity_mw || 0), 0) / 1000).toFixed(1);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: cfg.title,
    description: cfg.desc,
    url: `${cfg.domain}/`,
    about: [
      "AI Power Infrastructure",
      "Utility-Scale Battery Energy Storage Systems (BESS)",
      "Global Grid Interconnection Queues",
      "Due Diligence & Audit Briefs",
    ],
    hasPart: [
      { "@type": "WebSite", name: "AI Power Index", url: "https://aipowerindex.energy/" },
      { "@type": "WebSite", name: "BESS.REPORT", url: "https://bess.report/" },
      { "@type": "WebSite", name: "gridqueue.org", url: "https://gridqueue.org/" },
    ],
    publisher: { "@type": "Organization", name: "Firm Power Suite", url: "https://firmpower.org", email: "info@firmpower.org" },
  };

  const bodyHtml = `
  <section class="hero">
    <div class="wrap">
      <div style="font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:#7DD3FC;font-weight:700;margin-bottom:8px;">Institutional Benchmark Suite &middot; 2027–2035</div>
      <h1>${escHtml(cfg.tagline)}</h1>
      <p>${escHtml(cfg.desc)}</p>
      <div class="kpis">
        <div class="kpi"><div class="label">Verified Suite Assets</div><div class="val">${escHtml(latest.asset_count || assets.length)}</div><div class="sub">${aipiAssets.length} AIPI &middot; ${bessAssets.length} BESS (&ge; 100 MW queues)</div></div>
        <div class="kpi"><div class="label">Tracked Capacity</div><div class="val">${escHtml(totalGw)} GW</div><div class="sub">${escHtml(Number(latest.total_mw || 0).toLocaleString("en-US"))} MW attested</div></div>
        <div class="kpi"><div class="label">RFC 3161 Timestamps</div><div class="val">${escHtml(ci.tsa_verified_rows ?? assets.length)} / ${escHtml(ci.total_rows ?? assets.length)}</div><div class="sub">FreeTSA / DigiCert DER proofs</div></div>
        <div class="kpi"><div class="label">Hash Chain Integrity</div><div class="val">${ci.all_checks_passed === false ? "ALERT" : "100% INTACT"}</div><div class="sub">0 broken links &middot; NDA Private Vault</div></div>
      </div>
    </div>
  </section>
  <main class="wrap">
    <div class="grid-3" style="margin-bottom:24px;">
      <div class="card outlet-card">
        <div>
          <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:6px;">Outlet 01 &middot; Hyperscale AI Firm Power</div>
          <h2 style="margin:0 0 10px;font-size:22px;">AI Power Index</h2>
          <p style="color:#334155;font-size:14.5px;margin:0 0 14px;">Dedicated public ledger tracking physical firm power (nuclear, geothermal, CCGT, fuel cells, grid interconnection) for AI data centers from 2027 to 2035 — distinguishing binding PPAs and active construction from press-release MoUs.</p>
          <p style="font-size:13.5px;color:var(--muted);margin:0 0 18px;"><strong>${aipiAssets.length} verified assets</strong> &middot; <strong>${aipiGw} GW</strong> &middot; Interactive map, live ticker &amp; per-asset RFC 3161 dossiers</p>
        </div>
        <div>${renderAnchor("https://aipowerindex.energy/", "Open aipowerindex.energy &rarr;", 'class="btn"')}</div>
      </div>
      <div class="card outlet-card bess">
        <div>
          <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#0F5C6E;margin-bottom:6px;">Outlet 02 &middot; Utility Battery Storage</div>
          <h2 style="margin:0 0 10px;font-size:22px;">BESS.REPORT</h2>
          <p style="color:#334155;font-size:14.5px;margin:0 0 14px;">Global battery storage attrition &amp; grid interconnection ledger covering 100+ MW utility deployments across UK NESO TEC, US EIA-860M, ERCOT, CAISO, MISO, SPP, ISO-NE, Europe, Chile &amp; Australia NEM.</p>
          <p style="font-size:13.5px;color:var(--muted);margin:0 0 18px;"><strong>${bessAssets.length} verified assets</strong> &middot; <strong>${bessGw} GW</strong> &middot; Interactive map, live ticker &amp; COD slippage tracking</p>
        </div>
        <div>${renderAnchor("https://bess.report/", "Open bess.report &rarr;", 'class="btn" style="background:#0F5C6E;"')}</div>
      </div>
      <div class="card outlet-card grid">
        <div>
          <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#047857;margin-bottom:6px;">Outlet 03 &middot; Global Grid Queues</div>
          <h2 style="margin:0 0 10px;font-size:22px;">gridqueue.org</h2>
          <p style="color:#334155;font-size:14.5px;margin:0 0 14px;">Global Interconnection Queue Ledger — tracks 8,210+ active generation &amp; BESS projects across 11 ISO/TSO regions on 5 continents, separating raw queue hype (2,169 GW) from Tier-1 committed physical capacity (500 GW) with RFC 3161 timestamped feeds.</p>
          <p style="font-size:13.5px;color:var(--muted);margin:0 0 18px;"><strong>8,210+ active projects</strong> &middot; <strong>11 regions / 5 continents</strong> &middot; 2,169 GW raw vs. 500 GW Tier-1</p>
        </div>
        <div>${renderAnchor("https://gridqueue.org/", "Open gridqueue.org &rarr;", 'class="btn" style="background:#059669;"')}</div>
      </div>
    </div>

    <section class="card" id="audit-trail" aria-label="Cryptographic Audit Trail">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Trust &amp; Verification Architecture &middot; All 3 Pillars</div>
      <h2 style="margin:0 0 10px;font-size:21px;">Cryptographic Audit Trail (SHA-256 + RFC 3161)</h2>
      <p style="color:#334155;font-size:14.5px;margin:0 0 16px;">Every ledger in the Firm Power Suite — ${renderAnchor("https://aipowerindex.energy/", "aipowerindex.energy")}, ${renderAnchor("https://bess.report/", "bess.report")}, and ${renderAnchor("https://gridqueue.org/", "gridqueue.org")} — runs on the same offline-verifiable chain of custody built for investment committees, due diligence, and regulatory or legal audits.</p>
      <div class="grid-3">
        <div style="border:1px solid var(--border);border-radius:10px;padding:14px 16px;background:#F8FAFC;">
          <div style="font-size:12px;font-weight:700;color:var(--navy);margin-bottom:4px;">1. Official-Source Ingestion</div>
          <p style="margin:0;font-size:13.5px;color:#475569;">Automated ingestion directly from official ISO/TSO interconnection queues and government registers (UK NESO, US EIA-860M, ERCOT, CAISO, MISO, SPP, CTUIL, AEMO, CEN).</p>
        </div>
        <div style="border:1px solid var(--border);border-radius:10px;padding:14px 16px;background:#F8FAFC;">
          <div style="font-size:12px;font-weight:700;color:var(--navy);margin-bottom:4px;">2. Deterministic SHA-256 Hashing</div>
          <p style="margin:0;font-size:13.5px;color:#475569;">Every snapshot and detected change (diff) is canonically serialized and hashed with SHA-256 inside an append-only audit trail. Altering a single value invalidates the fingerprint.</p>
        </div>
        <div style="border:1px solid var(--border);border-radius:10px;padding:14px 16px;background:#F8FAFC;">
          <div style="font-size:12px;font-weight:700;color:var(--navy);margin-bottom:4px;">3. Independent RFC 3161 Timestamps (.tsr)</div>
          <p style="margin:0;font-size:13.5px;color:#475569;">Snapshots are stamped by independent RFC 3161 Time Stamping Authorities (FreeTSA / DigiCert), enabling zero-trust offline verification with OpenSSL and ${renderAnchor("https://github.com/cadan19/firmpower-verify", "firmpower-verify")}.</p>
        </div>
      </div>
    </section>

    <section class="card" id="briefs" aria-label="Due Diligence and Audit Briefs">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Unified Advisory &amp; Verification &middot; Async Delivery</div>
      <h2 style="margin:0 0 10px;font-size:21px;">Due Diligence &amp; Audit Briefs</h2>
      <p style="color:#334155;font-size:14.5px;margin:0 0 16px;">Standalone, asynchronously delivered briefs uniting all three pillars of the Firm Power Suite — <strong>Global Interconnection Queues</strong> (${renderAnchor("https://gridqueue.org/", "gridqueue.org")}), <strong>Utility BESS</strong> (${renderAnchor("https://bess.report/", "bess.report")}), and <strong>AI Power Infrastructure</strong> (${renderAnchor("https://aipowerindex.energy/", "aipowerindex.energy")}) — built for infrastructure lenders, M&amp;A teams, developers, and institutional energy buyers.</p>
      <div class="grid-3" style="margin-bottom:16px;">
        <div style="border:1px solid var(--border);border-radius:10px;padding:14px 16px;background:#F8FAFC;">
          <div style="font-size:12px;font-weight:700;color:var(--navy);margin-bottom:4px;">Physical Milestone Verification</div>
          <p style="margin:0;font-size:13.5px;color:#475569;">Independent cross-checks of signed interconnection agreements, EIA/NESO/CTUIL filings, construction status, and binding PPAs versus early-stage announcements.</p>
        </div>
        <div style="border:1px solid var(--border);border-radius:10px;padding:14px 16px;background:#F8FAFC;">
          <div style="font-size:12px;font-weight:700;color:var(--navy);margin-bottom:4px;">Queue Attrition &amp; Reality Ratios</div>
          <p style="margin:0;font-size:13.5px;color:#475569;">Regional raw-vs-Tier-1 queue audits, project-level CSV extracts, and historical withdrawal baselines across 11 ISO/TSO markets on 5 continents.</p>
        </div>
        <div style="border:1px solid var(--border);border-radius:10px;padding:14px 16px;background:#F8FAFC;">
          <div style="font-size:12px;font-weight:700;color:var(--navy);margin-bottom:4px;">COD Timelines &amp; Slippage</div>
          <p style="margin:0;font-size:13.5px;color:#475569;">Hash-chained <code>initial_cod_window</code> drift tracking, RFC 3161 proof packages, and realistic energization timelines for 2027–2035 planning.</p>
        </div>
      </div>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
        <a href="#inquiry" class="btn">Request a Brief (Async) &rarr;</a>
        <span style="font-size:13px;color:var(--muted);">Every delivered brief and CSV extract includes its corresponding <strong>SHA-256 hash</strong> and <strong>RFC 3161 timestamp reference</strong> &middot; No calls required.</span>
      </div>
    </section>

    <div class="card" id="audit-brief">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Institutional Due Diligence</div>
      <h2 style="margin:0 0 14px;font-size:21px;">Buyer &amp; Audit Brief (2027–2035)</h2>
      <div class="faq-item">
        <h3>1. How do <code>cod_slippage_flag</code> and <code>contract_reality</code> separate real megawatts from press releases?</h3>
        <p>Every asset ingested from official registers (UK NESO TEC, US EIA-860M) or curated ledgers locks its first-observed <code>initial_cod_window</code> inside an append-only PostgreSQL hash chain. Subsequent updates objectively classify schedule drift via <code>cod_slippage_flag</code> (<code>ON_TRACK</code>, <code>SLIPPED_6M</code>, <code>SLIPPED_12M_PLUS</code>, <code>CANCELLED</code>) while <code>contract_reality</code> separates physical progress (<code>EIA_UNDER_CONSTRUCTION</code>, <code>TEC_EXECUTED</code>, <code>IA_SIGNED_BINDING</code>, <code>Binding PPA</code>) from early-stage filings (<code>EIA_PLANNED_PERMITTED</code>, <code>PPA_DISCLOSED</code>, <code>QUEUE_STUDY_STAGE</code>, <code>ANNOUNCED_ONLY</code>).</p>
      </div>
      <div class="faq-item">
        <h3>2. Why do both outlets strictly enforce a &ge; 100 MW official-filing threshold for new queue additions?</h3>
        <p>Institutional power buyers, infrastructure lenders, and grid planners evaluate firm capacity at transmission scale. Publishing only verified <code>&ge; 100 MW</code> entries from official operator filings (while holding unverified news drafts unpublished) eliminates speculative noise and preserves benchmark auditability.</p>
      </div>
      <div class="faq-item">
        <h3>3. How can an auditor independently verify an attestation without trusting Firm Power servers?</h3>
        <p>Every attestation row computes a deterministic SHA-256 <code>row_hash</code>, receives an external RFC 3161 DER timestamp from FreeTSA (with DigiCert fallback), and is anchored daily at <code>07:15 UTC</code> into an open-source RFC-6962 SHA-256 Merkle root at ${renderAnchor("https://github.com/cadan19/firmpower-verify", "cadan19/firmpower-verify")}. Auditors run <code>python3 firmpower_verify.py --url ...</code> fully offline using Python stdlib and OpenSSL.</p>
      </div>
      <div class="faq-item">
        <h3>4. What is public versus reserved for institutional &amp; M&amp;A licensing?</h3>
        <p>Public web pages, <code>/api/v1/latest.json</code>, and <code>/api/v1/evidence.json</code> expose current attested metadata, latest SHA-256 digests, and latest RFC 3161 DER proofs (<code>latest_attestation_only</code>). Full multi-year historical time series and raw grid-queue archives stored inside the NDA-only Private Vault remain strictly restricted.</p>
      </div>
    </div>

    <div class="card">
      <div style="font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:4px;">Technical Integrity</div>
      <h2 style="margin:0 0 12px;font-size:20px;">Suite Architecture &amp; Digest Boundaries</h2>
      <div class="grid-2">
        <div>
          <ul style="margin:0;padding-left:18px;font-size:14px;color:#334155;">
            <li><strong>Engine-enforced immutability:</strong> PostgreSQL <code>BEFORE UPDATE OR DELETE OR TRUNCATE</code> triggers guard <code>fp_ledger.asset_attestations</code>.</li>
            <li><strong>Direct grid-queue ingestors:</strong> Automated CKAN/XLSX feeds for UK NESO TEC (di/vr <code>06:15 UTC</code>) and US EIA-860M / ERCOT BA (ma <code>06:20 UTC</code>).</li>
            <li><strong>Daily self-healing &amp; storage guard:</strong> <code>07:00 UTC</code> chain audit, RFC 3161 backfill, and automated rebuilds.</li>
          </ul>
        </div>
        <div>
          <pre style="margin:0;">curl -s "https://firmpower.org/api/v1/latest.json?site=all"
python3 firmpower_verify.py \\
  --url "https://firmpower.org/api/v1/evidence.json?key=aipi:418"</pre>
        </div>
      </div>
    </div>

    ${inquirySectionHtml()}

    ${legalDisclaimerHtml()}
  </main>
  ${inquiryScriptHtml()}`;

  return renderShell({ title: cfg.title, description: cfg.desc, canonicalPath: "/", jsonLd, bodyHtml });
}

function renderOutletHomePage(latest) {
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  const ci = latest.chain_integrity || {};
  const totalGw = (Number(latest.total_mw || 0) / 1000).toFixed(1);
  const markets = [...new Set(assets.map((a) => a.market_iso).filter(Boolean))].sort();
  const realities = [...new Set(assets.map((a) => a.contract_reality).filter(Boolean))].sort();
  const INITIAL_ROWS = 25;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    license: "https://creativecommons.org/licenses/by/4.0/",
    name: cfg.title,
    description: cfg.desc,
    url: `${cfg.domain}/`,
    dateModified: latest.generated_utc,
    creator: { "@type": "Organization", name: "Firm Power Suite", url: "https://firmpower.org" },
    distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${API_BASE}/api/v1/latest.json?site=${cfg.siteCode}` }],
  };

  const tickerButtons = assets.slice(0, 36).map((a) => {
    const tone = slippageTone(a.cod_slippage_flag);
    const dotCls = tone === "danger" ? "danger" : (tone === "warn" ? "warn" : "");
    return `<button type="button" class="fp-desk-item" data-key="${escHtml(a.asset_key)}" title="Jump to ${escHtml(a.asset_name)} in ledger"><span class="ticker-dot ${dotCls}" aria-hidden="true"></span><strong>${escHtml(a.asset_name)}</strong><span>(${escHtml(a.market_iso)} &middot; ${escHtml(fmtMw(a.capacity_mw))})</span><span class="fp-desk-sep">&middot;</span><span>${escHtml(a.contract_reality)}</span><span class="fp-desk-sep">&middot;</span><span>${escHtml(a.cod_slippage_flag || "ON_TRACK")}</span><span class="fp-desk-sep">&middot;</span><span>#${escHtml(String(a.row_hash || "").slice(0, 8))}</span></button>`;
  }).join("");

  const mapPoints = assets.map((a, idx) => {
    const [lat, lng] = coordsForAsset(a, idx);
    return {
      lat, lng,
      name: a.asset_name,
      iso: a.market_iso || "Global",
      mw: fmtMw(a.capacity_mw),
      mwh: a.capacity_mwh ? `${a.capacity_mwh} MWh` : "",
      reality: a.contract_reality || "Verified",
      slip: a.cod_slippage_flag || "ON_TRACK",
      cod: a.expected_cod_window || "TBD",
      tsa: Boolean(a.tsa_verified),
      href: assetPathFor(a),
    };
  });

  const rowsHtml = assets.map((a, idx) => {
    const evUrl = `${API_BASE}/api/v1/evidence.json?key=${encodeURIComponent(a.asset_key)}`;
    const extraCls = idx >= INITIAL_ROWS ? " class=\"extra-row\"" : "";
    return `<tr${extraCls} id="row-${escHtml(slugify(a.asset_key))}" data-key="${escHtml(a.asset_key)}" data-market="${escHtml(a.market_iso || "")}" data-reality="${escHtml(a.contract_reality || "")}">
      <td><a href="${escHtml(assetPathFor(a))}" style="font-weight:600;">${escHtml(a.asset_name)}</a><div class="mono" style="color:var(--muted);margin-top:2px;">${escHtml(a.asset_key)} &middot; ${escHtml(a.source_type)}</div></td>
      <td><strong>${escHtml(a.market_iso || "Global")}</strong></td>
      <td style="white-space:nowrap;"><strong>${escHtml(fmtMw(a.capacity_mw))}</strong>${a.capacity_mwh ? `<div style="font-size:12px;color:var(--muted);">${escHtml(a.capacity_mwh)} MWh</div>` : ""}</td>
      <td>${badgePill(a.contract_reality || "Verified", realityTone(a.contract_reality))}</td>
      <td>${badgePill(a.cod_slippage_flag || "ON_TRACK", slippageTone(a.cod_slippage_flag))}<div style="font-size:12px;color:var(--muted);margin-top:2px;">COD: ${escHtml(a.expected_cod_window || "TBD")}</div></td>
      <td class="mono" style="white-space:nowrap;">
        <a href="${escHtml(evUrl)}">Latest Proof</a>
        <div style="color:var(--muted);margin-top:2px;">#${escHtml(String(a.row_hash || "").slice(0, 10))} &middot; ${a.tsa_verified ? "RFC3161" : "Queued"}</div>
      </td>
    </tr>`;
  }).join("\n");

  const extraHead = `<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin=""/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>`;

  const bodyHtml = `
  <section class="hero">
    <div class="wrap">
      <h1>${escHtml(cfg.tagline)}</h1>
      <p>${escHtml(cfg.desc)}</p>
      <div class="kpis">
        <div class="kpi"><div class="label">Verified Assets</div><div class="val">${escHtml(latest.asset_count || assets.length)}</div><div class="sub">100% official queues &amp; curated ledgers</div></div>
        <div class="kpi"><div class="label">Tracked Capacity</div><div class="val">${escHtml(totalGw)} GW</div><div class="sub">${escHtml(Number(latest.total_mw || 0).toLocaleString("en-US"))} MW attested</div></div>
        <div class="kpi"><div class="label">RFC 3161 Timestamps</div><div class="val">${escHtml(ci.tsa_verified_rows ?? assets.length)} / ${escHtml(ci.total_rows ?? assets.length)}</div><div class="sub">FreeTSA / DigiCert DER proofs</div></div>
        <div class="kpi"><div class="label">Hash Chain Integrity</div><div class="val">${ci.all_checks_passed === false ? "ALERT" : "100% INTACT"}</div><div class="sub">0 broken links &middot; NDA Private Vault</div></div>
      </div>
    </div>
  </section>
  <main class="wrap">
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <h2 style="margin:0;font-size:19px;">Global Verified Footprint (${assets.length} Assets)</h2>
        <div style="font-size:12.5px;color:#334155;font-weight:500;"><span style="color:#10B981;">&#9679;</span> Binding / Under Construction &nbsp; <span style="color:#38BDF8;">&#9679;</span> Permitted / PPA &nbsp; <span style="color:#94A3B8;">&#9679;</span> Queue / Announced &nbsp; <span style="color:#EF4444;">&#9679;</span> Delayed / Cancelled</div>
      </div>
      <div class="map-shell">
        <div id="fp-map" role="region" aria-label="Interactive global asset map"></div>
        <div class="fp-desk-ticker" role="region" aria-label="Live Desk Attestations Ticker">
          <span class="fp-desk-badge"><span class="fp-desk-dot" aria-hidden="true"></span><span>LIVE DESK</span></span>
          <div class="fp-desk-viewport">
            <div class="fp-desk-track" id="fpDeskTrack">
              <div class="fp-desk-group">${tickerButtons}</div>
              <div class="fp-desk-group" aria-hidden="true">${tickerButtons}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="card" id="ledger">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:20px;">Cryptographically Attested Ledger (<span id="shownCount">${Math.min(INITIAL_ROWS, assets.length)}</span> of ${assets.length} shown)</h2>
        <div style="font-size:13px;color:var(--muted);">Updated UTC: <span class="mono">${escHtml(String(latest.generated_utc || new Date().toISOString()).slice(0, 19))}Z</span> &middot; <a href="${escHtml(API_BASE)}/api/v1/latest.json?site=${escHtml(cfg.siteCode)}">Raw JSON API</a></div>
      </div>
      <div class="controls">
        <input id="q" type="search" placeholder="Filter by project, asset_key, ISO, or source..."/>
        <select id="m"><option value="">All Markets / ISOs (${markets.length})</option>${markets.map((x) => `<option value="${escHtml(x)}">${escHtml(x)}</option>`).join("")}</select>
        <select id="r"><option value="">All Contract Realities</option>${realities.map((x) => `<option value="${escHtml(x)}">${escHtml(x)}</option>`).join("")}</select>
      </div>
      <div class="table-wrap">
        <table id="ledgerTable">
          <thead>
            <tr>
              <th>Asset &amp; Official Source</th>
              <th>Market / ISO</th>
              <th>Capacity</th>
              <th>Contract Reality</th>
              <th>COD Slippage</th>
              <th>Evidence Proof</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
      ${assets.length > INITIAL_ROWS ? `<div style="text-align:center;margin-top:16px;"><button id="toggleAllBtn" type="button" class="btn btn-outline">Toon alle ${assets.length} projecten</button></div>` : ""}
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:18px;">Offline Verification &amp; M&amp;A Data Scope</h2>
      <p style="color:var(--muted);font-size:14px;margin-top:0;">Public <code>/api/v1/evidence.json</code> serves the latest attestation + RFC 3161 proof only. Full multi-year historical time series and raw grid-queue archives stay strictly inside the NDA Private Vault. Daily Merkle root anchored at <code>07:15 UTC</code> in ${renderAnchor("https://github.com/cadan19/firmpower-verify", "cadan19/firmpower-verify")}.</p>
      <pre>curl -s "${escHtml(API_BASE)}/api/v1/latest.json?site=${escHtml(cfg.siteCode)}"
python3 firmpower_verify.py --url "${escHtml(API_BASE)}/api/v1/evidence.json?key=${escHtml(assets[0]?.asset_key || "aipi:418")}"</pre>
    </div>

    ${inquirySectionHtml()}

    ${legalDisclaimerHtml()}
  </main>
  ${inquiryScriptHtml()}
  <script>
    window.__FP_POINTS__ = ${JSON.stringify(mapPoints).replaceAll("</", "<\\/")};
    (function(){
      var INITIAL = ${INITIAL_ROWS};
      var expanded = false;
      var q = document.getElementById('q'), m = document.getElementById('m'), r = document.getElementById('r');
      var btn = document.getElementById('toggleAllBtn'), cnt = document.getElementById('shownCount');
      var rows = Array.from(document.querySelectorAll('#ledgerTable tbody tr'));
      function esc(s){
        return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
      }
      function apply(){
        var qv = (q.value || '').toLowerCase(), mv = m.value, rv = r.value;
        var filtering = Boolean(qv || mv || rv);
        var shown = 0;
        rows.forEach(function(tr, idx){
          var match = (!mv || tr.dataset.market === mv) && (!rv || tr.dataset.reality === rv) && (!qv || tr.textContent.toLowerCase().includes(qv));
          var show = match && (filtering || expanded || idx < INITIAL);
          tr.style.display = show ? 'table-row' : 'none';
          if (show) shown++;
        });
        if (cnt) cnt.textContent = String(shown);
        if (btn) {
          btn.style.display = filtering ? 'none' : 'inline-block';
          btn.textContent = expanded ? 'Toon compact overzicht (25)' : 'Toon alle ${assets.length} projecten';
        }
      }
      if (btn) btn.addEventListener('click', function(){ expanded = !expanded; apply(); });
      q.addEventListener('input', apply); m.addEventListener('change', apply); r.addEventListener('change', apply);
      apply();

      var track = document.getElementById('fpDeskTrack');
      var highlightTimer = null;
      function updateTickerSpeed(){
        if (!track) return;
        var firstGroup = track.querySelector('.fp-desk-group');
        var w = firstGroup ? firstGroup.getBoundingClientRect().width : 0;
        var dur = Math.max(80, Math.min(140, Math.round((w || 3600) / 40)));
        track.style.setProperty('--fp-ticker-dur', dur + 's');
      }
      updateTickerSpeed();
      window.addEventListener('resize', updateTickerSpeed);
      if (track) {
        track.addEventListener('click', function(ev){
          var item = ev.target.closest('.fp-desk-item');
          if (!item) return;
          var key = item.getAttribute('data-key');
          var idx = rows.findIndex(function(tr){ return tr.dataset.key === key; });
          if (idx < 0) return;
          var targetRow = trsFallback(rows, idx);
          if (q.value || m.value || r.value) {
            q.value = ''; m.value = ''; r.value = '';
          }
          if (idx >= INITIAL) expanded = true;
          apply();
          targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          rows.forEach(function(tr){ tr.classList.remove('row-highlight'); });
          targetRow.classList.add('row-highlight');
          if (highlightTimer) clearTimeout(highlightTimer);
          highlightTimer = setTimeout(function(){ targetRow.classList.remove('row-highlight'); }, 4000);
        });
      }
      function trsFallback(arr, i){ return arr[i]; }

      if (window.L && document.getElementById('fp-map')) {
        var map = L.map('fp-map', { scrollWheelZoom: false }).setView([32, -18], 2);
        var primaryTiles = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 16,
          attribution: 'Tiles &copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a> &mdash; Esri, DeLorme, NAVTEQ'
        }).addTo(map);
        var refLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 16,
          opacity: 0.72,
          zIndex: 2
        }).addTo(map);
        var tileErrors = 0;
        var fallbackApplied = false;
        primaryTiles.on('tileerror', function(){
          tileErrors++;
          if (!fallbackApplied && tileErrors >= 2) {
            fallbackApplied = true;
            map.removeLayer(primaryTiles);
            map.removeLayer(refLabels);
            L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
              maxZoom: 19,
              className: 'fp-osm-dark',
              attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
            }).addTo(map);
          }
        });
        (window.__FP_POINTS__ || []).forEach(function(p){
          var fill = '#94A3B8', stroke = '#F1F5F9';
          var rl = String(p.reality || '').toUpperCase();
          var sl = String(p.slip || '').toUpperCase();
          if (sl.includes('CANCEL') || sl.includes('12M') || sl.includes('DELAY')) { fill = '#EF4444'; stroke = '#FEE2E2'; }
          else if (rl.includes('CONSTRUCTION') || rl.includes('BINDING') || rl.includes('TEC_EXECUTED') || rl.includes('IA_SIGNED')) { fill = '#10B981'; stroke = '#D1FAE5'; }
          else if (rl.includes('PERMITTED') || rl.includes('PPA')) { fill = '#38BDF8'; stroke = '#E0F2FE'; }
          var cap = esc(p.mw) + (p.mwh ? ' / ' + esc(p.mwh) : '');
          L.circleMarker([p.lat, p.lng], { radius: 6, color: stroke, weight: 1.5, fillColor: fill, fillOpacity: 0.92 })
            .addTo(map)
            .bindPopup(
              '<strong>' + esc(p.name) + '</strong><br/>' +
              esc(p.iso) + ' &middot; ' + cap + '<br/>' +
              'Reality: ' + esc(p.reality) + '<br/>' +
              'COD: ' + esc(p.cod) + ' (' + esc(p.slip) + ')<br/>' +
              'Attestation: ' + (p.tsa ? 'RFC 3161 verified' : 'Pending') + '<br/>' +
              '<a href="' + esc(p.href) + '">Open Evidence Dossier &rarr;</a>'
            );
        });
      }
    })();
  </script>`;

  return renderShell({ title: cfg.title, description: cfg.desc, canonicalPath: "/", jsonLd, extraHead, bodyHtml });
}

function buildLlmsTxt(latest, full = false) {
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  const header = [
    `# ${cfg.brand} (${cfg.domain})`,
    ``,
    `> ${cfg.desc}`,
    ``,
    `## Cryptographic Methodology & M&A Boundaries`,
    `- **Append-only hash chain:** PostgreSQL engine-enforced \`BEFORE UPDATE OR DELETE OR TRUNCATE\` immutability on \`fp_ledger.asset_attestations\`.`,
    `- **RFC 3161 Trusted Timestamping:** FreeTSA primary (DigiCert fallback) DER tokens.`,
    `- **Public Scope (\`latest_attestation_only\`):** Public \`/api/v1/evidence.json\` exposes ONLY the latest attestation + RFC 3161 proof. Full multi-year historical series & NDA Private Vault raw snapshots are strictly restricted to institutional / M&A licensing.`,
    `- **Daily Merkle Transparency Log:** https://github.com/cadan19/firmpower-verify (\`07:15 UTC\` daily RFC-6962 SHA-256 root).`,
    ``,
    `## Public Machine-Readable Endpoints`,
    `- Latest Attestations JSON: ${API_BASE}/api/v1/latest.json?site=${cfg.siteCode}`,
    `- Latest Asset Evidence Pack JSON: ${API_BASE}/api/v1/evidence.json?key=<asset_key>`,
    `- Live SVG Verification Badge: ${API_BASE}/api/v1/badge.svg?key=<asset_key>`,
    `- RFC-6962 Merkle Feed JSON: ${API_BASE}/api/v1/merkle-feed.json`,
    `- OpenAPI 3.1 Spec: ${cfg.domain}/openapi.json`,
    `- RSS Feed: ${cfg.domain}/feed.xml`,
    `- Sitemap: ${cfg.domain}/sitemap.xml`,
    ``,
    `## Coverage Summary (${String(latest.generated_utc || new Date().toISOString()).slice(0, 10)})`,
    `- Verified Assets: ${assets.length}`,
    `- Total Tracked Capacity: ${latest.total_mw} MW`,
    ``,
  ];
  if (!full) {
    header.push(`## Sample Attested Assets (Top 15 by MW — see /llms-full.txt for all ${assets.length})`);
    for (const a of assets.slice(0, 15)) {
      const origin = SITE_MODE === "hub" ? (a.site_code === "bess" ? "https://bess.report" : "https://aipowerindex.energy") : cfg.domain;
      header.push(`- [${a.asset_name} (${a.market_iso}, ${fmtMw(a.capacity_mw)})](${origin}${assetPathFor(a)}) — key=\`${a.asset_key}\`, reality=\`${a.contract_reality}\`, slippage=\`${a.cod_slippage_flag}\`, row_hash=\`${a.row_hash}\``);
    }
    return header.join("\n") + "\n";
  }
  header.push(`## Complete Verified Asset Registry (${assets.length} Assets)`);
  for (const a of assets) {
    const origin = SITE_MODE === "hub" ? (a.site_code === "bess" ? "https://bess.report" : "https://aipowerindex.energy") : cfg.domain;
    header.push(`- **${a.asset_name}** | key=\`${a.asset_key}\` | site=\`${a.site_code}\` | market=\`${a.market_iso}\` | mw=\`${a.capacity_mw ?? "TBD"}\` | cod=\`${a.expected_cod_window ?? "TBD"}\` | slippage=\`${a.cod_slippage_flag}\` | reality=\`${a.contract_reality}\` | source=\`${a.source_type}\` | norm_sha256=\`${a.norm_sha256}\` | row_hash=\`${a.row_hash}\` | page=${origin}${assetPathFor(a)}`);
  }
  return header.join("\n") + "\n";
}

function buildOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: `${cfg.brand} Public Cryptographic Evidence API`,
      version: "1.1.0",
      description: `${cfg.desc} Public /api/v1/evidence.json returns latest_attestation_only; multi-year historical series & NDA Private Vault require institutional/M&A licensing.`,
      license: { name: "MIT (Verifier CLI)", url: "https://github.com/cadan19/firmpower-verify" },
    },
    servers: [{ url: API_BASE, description: "Cloudflare Edge Proxy (<20ms cached)" }],
    paths: {
      "/api/v1/latest.json": { get: { summary: "Latest attested physical firm power & BESS assets", parameters: [{ name: "site", in: "query", schema: { type: "string", enum: ["all", "aipi", "bess"] } }], responses: { "200": { description: "JSON array of latest asset attestations" } } } },
      "/api/v1/evidence.json": { get: { summary: "Latest attestation JSON Evidence Pack + RFC 3161 DER proof (public_scope: latest_attestation_only)", parameters: [{ name: "key", in: "query", required: true, schema: { type: "string" } }], responses: { "200": { description: "Latest-only JSON Evidence Pack" }, "404": { description: "Asset not found" } } } },
      "/api/v1/badge.svg": { get: { summary: "Embeddable SVG verification badge", parameters: [{ name: "key", in: "query", required: true, schema: { type: "string" } }], responses: { "200": { description: "image/svg+xml badge" } } } },
      "/api/v1/merkle-feed.json": { get: { summary: "Public row_hash leaves for RFC-6962 Merkle root verification", responses: { "200": { description: "JSON Merkle leaf feed" } } } },
    },
  };
}

function buildRss(latest) {
  const assets = (Array.isArray(latest.assets) ? latest.assets : []).slice(0, 50);
  const items = assets.map((a) => {
    const pubDate = a.observed_utc ? new Date(a.observed_utc).toUTCString() : new Date().toUTCString();
    const origin = SITE_MODE === "hub" ? (a.site_code === "bess" ? "https://bess.report" : "https://aipowerindex.energy") : cfg.domain;
    const link = `${origin}${assetPathFor(a)}`;
    return `    <item>
      <title>${escXml(`${a.asset_name} — ${a.market_iso} (${fmtMw(a.capacity_mw)} · ${a.contract_reality})`)}</title>
      <link>${escXml(link)}</link>
      <guid isPermaLink="false">${escXml(`${a.asset_key}-${a.row_hash}`)}</guid>
      <pubDate>${escXml(pubDate)}</pubDate>
      <description>${escXml(`Asset: ${a.asset_name} | Market: ${a.market_iso} | Capacity: ${fmtMw(a.capacity_mw)} | COD: ${a.expected_cod_window || "TBD"} | Slippage: ${a.cod_slippage_flag} | Reality: ${a.contract_reality} | row_hash: ${a.row_hash}`)}</description>
    </item>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>${escXml(cfg.title)}</title>\n    <link>${escXml(cfg.domain)}/</link>\n    <description>${escXml(cfg.desc)}</description>\n    <language>en-us</language>\n    <lastBuildDate>${escXml(new Date().toUTCString())}</lastBuildDate>\n    <atom:link href="${escXml(cfg.domain)}/feed.xml" rel="self" type="application/rss+xml"/>\n${items}\n  </channel>\n</rss>\n`;
}

function buildSitemap(urls) {
  const today = new Date().toISOString().slice(0, 10);
  const entries = urls.map((u) => `  <url><loc>${escXml(u.loc)}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

async function fetchLatestJson(siteCode) {
  const candidates = [`${API_BASE}/api/v1/latest.json?site=${siteCode}`];
  if (BUILD_FALLBACK_ORIGIN && BUILD_FALLBACK_ORIGIN !== API_BASE) {
    candidates.push(`${BUILD_FALLBACK_ORIGIN}/api/v1/latest.json?site=${siteCode}`);
  }
  let lastErr = null;
  for (const url of candidates) {
    try {
      console.log(`Fetching live FirmPower attestations from ${url} ...`);
      const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "firmpower-pages-builder/1.1" } });
      if (res.ok && (res.headers.get("content-type") || "").toLowerCase().includes("json")) return await res.json();
      lastErr = new Error(`HTTP ${res.status} from ${url}`);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Failed to fetch FirmPower attestations");
}

async function main() {
  const latest = await fetchLatestJson(cfg.siteCode);
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const sitemapUrls = [{ loc: `${cfg.domain}/`, priority: "1.0" }];
  if (SITE_MODE === "hub") {
    fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderHubHomePage(latest), "utf8");
  } else {
    fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderOutletHomePage(latest), "utf8");
    for (const a of assets) {
      const rel = assetPathFor(a);
      const outDir = path.join(DIST_DIR, rel.replace(/^\/+/, ""));
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, "index.html"), renderAssetPage(a), "utf8");
      sitemapUrls.push({ loc: `${cfg.domain}${rel}`, priority: "0.8" });
    }
  }

  fs.writeFileSync(path.join(DIST_DIR, "llms.txt"), buildLlmsTxt(latest, false), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "llms-full.txt"), buildLlmsTxt(latest, true), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "openapi.json"), JSON.stringify(buildOpenApi(), null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "feed.xml"), buildRss(latest), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "sitemap.xml"), buildSitemap(sitemapUrls), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${cfg.domain}/sitemap.xml\n`, "utf8");
  fs.writeFileSync(
    path.join(DIST_DIR, "_headers"),
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: https://server.arcgisonline.com https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://firmpower.org https://aipowerindex.energy https://bess.report; connect-src 'self' https://firmpower.org https://aipowerindex.energy https://bess.report; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      "",
    ].join("\n"),
    "utf8"
  );
  console.log(`Built ${cfg.brand} (${SITE_MODE}): ${sitemapUrls.length} sitemap URLs -> ${DIST_DIR}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
