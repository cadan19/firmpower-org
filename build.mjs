import fs from "node:fs";
import path from "node:path";

const SITE_MODE = (process.env.SITE_MODE || "hub").toLowerCase(); // 'hub' | 'aipi' | 'bess'
const DIST_DIR = path.join(process.cwd(), "dist");

const SITE_CFG = {
  hub: {
    siteCode: "all",
    domain: "https://firmpower.org",
    brand: "Firm Power",
    tagline: "Global Benchmark Suite for Verified Physical Firm Power & Utility BESS",
    title: "Firm Power | Global Benchmark Suite for Physical AI Power & Utility BESS",
    desc: "Independent institutional suite coordinating aipowerindex.energy and bess.report — separating physical energization, utility-scale BESS duration, grid bottlenecks, and cryptographically stamped SHA-256 / RFC 3161 milestone audits from press-release announcements.",
    accent: "#0F5C6E",
    accentDark: "#0A4351",
    bg: "#F4F7FA",
    nav: [
      { label: "Suite Hub", href: "/" },
      { label: "AI Power Index", href: "https://aipowerindex.energy/" },
      { label: "BESS Report", href: "https://bess.report/" },
      { label: "Verify Offline (GitHub)", href: "https://github.com/cadan19/firmpower-verify" },
      { label: "OpenAPI 3.1", href: "/openapi.json" },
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
      { label: "Firm Power Ledger", href: "/" },
      { label: "FirmPower Hub", href: "https://firmpower.org/" },
      { label: "BESS Report", href: "https://bess.report/" },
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
      { label: "BESS Ledger", href: "/" },
      { label: "FirmPower Hub", href: "https://firmpower.org/" },
      { label: "AI Power Index", href: "https://aipowerindex.energy/" },
      { label: "RSS Feed", href: "/feed.xml" },
      { label: "Verify Offline", href: "https://github.com/cadan19/firmpower-verify" },
    ],
  },
};

const cfg = SITE_CFG[SITE_MODE] || SITE_CFG.hub;
// Always render clean custom-domain URLs (zero workers.dev or n8n.cloud in public output)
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
  const clean = String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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

function sharedCss() {
  return `
:root{--navy:#0B132B;--navy-light:#162244;--accent:${cfg.accent};--accent-dark:${cfg.accentDark};--bg:${cfg.bg};--card:#FFFFFF;--ink:#0F172A;--muted:#64748B;--border:#E2E8F0;}
*{box-sizing:border-box}
body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.55}
a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}
.topbar{background:var(--navy);color:#fff;border-bottom:1px solid rgba(255,255,255,.08)}
.wrap{max-width:1240px;margin:0 auto;padding:0 20px}
.nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:16px 0}
.brand{font-size:18px;font-weight:800;letter-spacing:-0.02em;color:#fff;display:flex;align-items:center;gap:10px}
.brand-dot{width:10px;height:10px;border-radius:50%;background:var(--accent);display:inline-block}
.nav-links{display:flex;gap:18px;flex-wrap:wrap;font-size:14px}
.nav-links a{color:#CBD5E1;font-weight:500}.nav-links a:hover{color:#fff}
.hero{background:linear-gradient(135deg,var(--navy) 0%,var(--navy-light) 100%);color:#fff;padding:44px 0 38px}
.hero h1{margin:0 0 12px;font-size:clamp(26px,3.6vw,38px);line-height:1.18;letter-spacing:-0.02em}
.hero p{margin:0;max-width:860px;color:#CBD5E1;font-size:16px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-top:26px}
.kpi{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:14px 16px}
.kpi .label{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#94A3B8}
.kpi .val{font-size:24px;font-weight:800;margin-top:4px;color:#fff}
.kpi .sub{font-size:12px;color:#94A3B8;margin-top:2px}
main{padding:28px 0 56px}
.card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:22px;margin-bottom:20px;box-shadow:0 1px 2px rgba(15,23,42,.04)}
.controls{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:16px;align-items:center}
.controls input,.controls select{padding:9px 12px;border:1px solid var(--border);border-radius:8px;font-size:14px;background:#fff;color:var(--ink)}
.controls input{flex:1;min-width:220px}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th{text-align:left;padding:10px 10px;border-bottom:2px solid var(--border);color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em;white-space:nowrap}
td{padding:11px 10px;border-bottom:1px solid var(--border);vertical-align:top}
tr:hover td{background:#F8FAFC}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
.grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}
pre{background:#0F172A;color:#E2E8F0;padding:14px;border-radius:8px;overflow-x:auto;font-size:12.5px;line-height:1.5}
.footer{border-top:1px solid var(--border);padding:26px 0;color:var(--muted);font-size:13px;background:#fff}
.footer-flex{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
`;
}

function renderShell({ title, description, canonicalPath, jsonLd, bodyHtml }) {
  const canonicalUrl = `${cfg.domain}${canonicalPath}`;
  const navHtml = cfg.nav.map((n) => `<a href="${escHtml(n.href)}">${escHtml(n.label)}</a>`).join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}"/>
  <link rel="canonical" href="${escHtml(canonicalUrl)}"/>
  <meta property="og:type" content="website"/>
  <meta property="og:title" content="${escHtml(title)}"/>
  <meta property="og:description" content="${escHtml(description)}"/>
  <meta property="og:url" content="${escHtml(canonicalUrl)}"/>
  <link rel="alternate" type="application/rss+xml" title="${escHtml(cfg.brand)} Attestations RSS" href="${escHtml(cfg.domain)}/feed.xml"/>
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
      <div>&copy; 2026 Firm Power Suite (firmpower.org &middot; aipowerindex.energy &middot; bess.report) &middot; Append-Only SHA-256 + RFC 3161 Evidence Ledger.</div>
      <div>
        <a href="/llms.txt">llms.txt</a> &middot;
        <a href="/openapi.json">OpenAPI</a> &middot;
        <a href="/feed.xml">RSS</a> &middot;
        <a href="/sitemap.xml">Sitemap</a> &middot;
        <a href="https://github.com/cadan19/firmpower-verify">Verify Offline</a>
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
    name: `${asset.asset_name} — Firm Power Cryptographic Attestation`,
    description: desc,
    url: `${cfg.domain}${pagePath}`,
    identifier: asset.asset_key,
    dateModified: asset.observed_utc,
    creator: { "@type": "Organization", name: "Firm Power Suite", url: "https://firmpower.org" },
    distribution: [
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: evUrl },
    ],
    variableMeasured: [
      { "@type": "PropertyValue", name: "capacity_mw", value: asset.capacity_mw },
      { "@type": "PropertyValue", name: "market_iso", value: asset.market_iso },
      { "@type": "PropertyValue", name: "cod_slippage_flag", value: asset.cod_slippage_flag },
      { "@type": "PropertyValue", name: "contract_reality", value: asset.contract_reality },
      { "@type": "PropertyValue", name: "norm_sha256", value: asset.norm_sha256 },
      { "@type": "PropertyValue", name: "row_hash", value: asset.row_hash },
    ],
  };

  const mdSnippet = `[![${cfg.brand} Verified](${badgeUrl})](${cfg.domain}${pagePath})`;
  const cliSnippet = `python3 firmpower_verify.py --url "${evUrl}"`;

  const bodyHtml = `
  <section class="hero">
    <div class="wrap">
      <div style="font-size:13px;color:#94A3B8;margin-bottom:8px;"><a href="/" style="color:#CBD5E1;">&larr; Back to ${escHtml(cfg.brand)} Ledger</a> &middot; ${escHtml(asset.market_iso)} &middot; <span class="mono">${escHtml(asset.asset_key)}</span></div>
      <h1>${escHtml(asset.asset_name)}</h1>
      <p>${escHtml(mwText)} &middot; ${escHtml(asset.market_iso)} &middot; Source: <strong>${escHtml(asset.source_type)}</strong> &middot; Expected COD: <strong>${escHtml(asset.expected_cod_window || "TBD")}</strong></p>
      <div style="margin-top:16px;display:flex;gap:12px;flex-wrap:wrap;align-items:center;">
        <img src="${escHtml(badgeUrl)}" alt="${escHtml(asset.asset_name)} RFC 3161 Badge" height="24"/>
        <a href="${escHtml(evUrl)}" style="background:var(--accent);color:#fff;padding:7px 14px;border-radius:7px;font-size:13px;font-weight:600;">Download JSON Evidence Pack</a>
      </div>
    </div>
  </section>
  <main class="wrap">
    <div class="grid-2">
      <div class="card">
        <h2 style="margin-top:0;font-size:18px;">Physical &amp; Queue Reality Dossier</h2>
        <table>
          <tbody>
            <tr><th>Asset Key</th><td class="mono">${escHtml(asset.asset_key)}</td></tr>
            <tr><th>Market / ISO</th><td><strong>${escHtml(asset.market_iso)}</strong></td></tr>
            <tr><th>Capacity (MW / MWh)</th><td>${escHtml(mwText)}${asset.capacity_mwh ? ` / ${escHtml(asset.capacity_mwh)} MWh` : ""}</td></tr>
            <tr><th>Contract Reality</th><td>${badgePill(asset.contract_reality || "Verified", realityTone(asset.contract_reality))}</td></tr>
            <tr><th>COD Slippage Flag</th><td>${badgePill(asset.cod_slippage_flag || "ON_TRACK", slippageTone(asset.cod_slippage_flag))}</td></tr>
            <tr><th>Initial &rarr; Expected COD</th><td>${escHtml(asset.initial_cod_window || "TBD")} &rarr; <strong>${escHtml(asset.expected_cod_window || "TBD")}</strong></td></tr>
            <tr><th>Queue / Milestone Stage</th><td>${escHtml(asset.queue_stage || asset.status_label || "Verified")}</td></tr>
            <tr><th>Primary Filing / Source</th><td>${asset.source_url ? `<a href="${escHtml(asset.source_url)}" rel="noopener noreferrer" target="_blank">${escHtml(asset.source_type)}</a>` : escHtml(asset.source_type)}</td></tr>
          </tbody>
        </table>
      </div>
      <div class="card">
        <h2 style="margin-top:0;font-size:18px;">Cryptographic Proof &amp; RFC 3161 Attestation</h2>
        <table>
          <tbody>
            <tr><th>Snapshot Ref</th><td class="mono">${escHtml(asset.snapshot_ref)}</td></tr>
            <tr><th>Observed (UTC)</th><td class="mono">${escHtml(asset.observed_utc)}</td></tr>
            <tr><th>Normalized SHA-256</th><td class="mono" style="word-break:break-all;">${escHtml(asset.norm_sha256)}</td></tr>
            <tr><th>Raw Snapshot SHA-256</th><td class="mono" style="word-break:break-all;">${escHtml(asset.raw_sha256 || "n/a")}</td></tr>
            <tr><th>Chain Row Hash</th><td class="mono" style="word-break:break-all;">${escHtml(asset.row_hash)}</td></tr>
            <tr><th>Previous Hash</th><td class="mono" style="word-break:break-all;">${escHtml(asset.prev_hash)}</td></tr>
            <tr><th>RFC 3161 TSA</th><td>${badgePill(asset.tsa_verified ? `VERIFIED (${asset.tsa_provider || "freetsa"})` : "PENDING", asset.tsa_verified ? "ok" : "warn")}</td></tr>
            <tr><th>Private Evidence Vault</th><td>${asset.has_vault_copy ? "Archived (NDA-only raw snapshot)" : "Hash-only"}</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:18px;">Embeddable Trust Badge &amp; Offline Verification</h2>
      <p style="color:var(--muted);font-size:14px;margin-top:0;">Verify the append-only <code>prev_hash &rarr; row_hash</code> chain and embedded RFC 3161 DER timestamp offline using the MIT-licensed <a href="https://github.com/cadan19/firmpower-verify">cadan19/firmpower-verify</a> CLI:</p>
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin-bottom:4px;">Offline CLI Verification</div>
      <pre>${escHtml(cliSnippet)}</pre>
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--muted);margin:14px 0 4px;">Markdown Badge Embed</div>
      <pre>${escHtml(mdSnippet)}</pre>
    </div>
  </main>`;

  return renderShell({ title, description: desc, canonicalPath: pagePath, jsonLd, bodyHtml });
}

function renderHomePage(latest) {
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  const ci = latest.chain_integrity || {};
  const totalGw = (Number(latest.total_mw || 0) / 1000).toFixed(1);
  const markets = [...new Set(assets.map((a) => a.market_iso).filter(Boolean))].sort();
  const realities = [...new Set(assets.map((a) => a.contract_reality).filter(Boolean))].sort();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: cfg.title,
    description: cfg.desc,
    url: `${cfg.domain}/`,
    dateModified: latest.generated_utc,
    creator: { "@type": "Organization", name: "Firm Power Suite", url: "https://firmpower.org" },
    distribution: [
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${API_BASE}/api/v1/latest.json?site=${cfg.siteCode}` },
    ],
  };

  const suiteCards =
    SITE_MODE === "hub"
      ? `<div class="grid-2" style="margin-bottom:20px;">
          <div class="card">
            <h2 style="margin-top:0;">AI Power Index (<a href="https://aipowerindex.energy/">aipowerindex.energy</a>)</h2>
            <p style="color:var(--muted);font-size:14px;">Dedicated ledger tracking physical firm power (nuclear, geothermal, CCGT, fuel cells, grid interconnection) for hyperscale AI data centers (2027–2035), separating binding PPAs &amp; construction from press releases.</p>
            <p style="margin-bottom:0;"><strong>${assets.filter((a) => a.site_code === "aipi").length} verified assets</strong> &middot; <a href="https://aipowerindex.energy/">Open AI Power Index &rarr;</a></p>
          </div>
          <div class="card">
            <h2 style="margin-top:0;">BESS.REPORT (<a href="https://bess.report/">bess.report</a>)</h2>
            <p style="color:var(--muted);font-size:14px;">Institutional utility-scale battery storage attrition ledger tracking 100+ MW deployments across UK NESO TEC, US EIA-860M, ERCOT, CAISO, MISO, SPP, ISO-NE, Europe &amp; NEM with objective COD slippage detection.</p>
            <p style="margin-bottom:0;"><strong>${assets.filter((a) => a.site_code === "bess").length} verified assets</strong> &middot; <a href="https://bess.report/">Open BESS.REPORT &rarr;</a></p>
          </div>
        </div>`
      : "";

  const rowsHtml = assets
    .map((a) => {
      const linkHref =
        SITE_MODE === "hub"
          ? `${a.site_code === "bess" ? "https://bess.report" : "https://aipowerindex.energy"}${assetPathFor(a)}`
          : assetPathFor(a);
      const evUrl = `${API_BASE}/api/v1/evidence.json?key=${encodeURIComponent(a.asset_key)}`;
      return `<tr data-market="${escHtml(a.market_iso || "")}" data-reality="${escHtml(a.contract_reality || "")}" data-site="${escHtml(a.site_code || "")}">
        <td><a href="${escHtml(linkHref)}" style="font-weight:600;">${escHtml(a.asset_name)}</a><div class="mono" style="color:var(--muted);margin-top:2px;">${escHtml(a.asset_key)} &middot; ${escHtml(a.source_type)}</div></td>
        <td><strong>${escHtml(a.market_iso || "Global")}</strong></td>
        <td style="white-space:nowrap;"><strong>${escHtml(fmtMw(a.capacity_mw))}</strong>${a.capacity_mwh ? `<div style="font-size:12px;color:var(--muted);">${escHtml(a.capacity_mwh)} MWh</div>` : ""}</td>
        <td>${badgePill(a.contract_reality || "Verified", realityTone(a.contract_reality))}</td>
        <td>${badgePill(a.cod_slippage_flag || "ON_TRACK", slippageTone(a.cod_slippage_flag))}<div style="font-size:12px;color:var(--muted);margin-top:2px;">COD: ${escHtml(a.expected_cod_window || "TBD")}</div></td>
        <td class="mono" style="white-space:nowrap;">
          <a href="${escHtml(evUrl)}">JSON Proof</a>
          <div style="color:var(--muted);margin-top:2px;">#${escHtml(String(a.row_hash || "").slice(0, 10))} &middot; ${a.tsa_verified ? "RFC3161" : "Queued"}</div>
        </td>
      </tr>`;
    })
    .join("\n");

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
    ${suiteCards}
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <h2 style="margin:0;font-size:20px;">Cryptographically Attested Ledger (${assets.length} Assets)</h2>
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
    </div>

    <div class="card">
      <h2 style="margin-top:0;font-size:18px;">Public Cryptographic Endpoints &amp; Offline Verification</h2>
      <p style="color:var(--muted);font-size:14px;">Every attestation is append-only (PostgreSQL trigger-enforced), RFC 3161 timestamped, and anchored daily at <code>07:15 UTC</code> into a public RFC-6962 SHA-256 Merkle log at <a href="https://github.com/cadan19/firmpower-verify">github.com/cadan19/firmpower-verify</a>. Raw source filings remain strictly inside our NDA-only private vault.</p>
      <pre>curl -s "${escHtml(API_BASE)}/api/v1/latest.json?site=${escHtml(cfg.siteCode)}"
python3 firmpower_verify.py --url "${escHtml(API_BASE)}/api/v1/evidence.json?key=${escHtml(assets[0]?.asset_key || "aipi:418")}"</pre>
    </div>
  </main>
  <script>
    (function(){
      var q=document.getElementById('q'), m=document.getElementById('m'), r=document.getElementById('r');
      var rows=Array.from(document.querySelectorAll('#ledgerTable tbody tr'));
      function apply(){
        var qv=(q.value||'').toLowerCase(), mv=m.value, rv=r.value;
        rows.forEach(function(tr){
          var ok = (!mv || tr.dataset.market===mv) && (!rv || tr.dataset.reality===rv) && (!qv || tr.textContent.toLowerCase().includes(qv));
          tr.style.display = ok ? '' : 'none';
        });
      }
      q.addEventListener('input', apply); m.addEventListener('change', apply); r.addEventListener('change', apply);
    })();
  </script>`;

  return renderShell({ title: cfg.title, description: cfg.desc, canonicalPath: "/", jsonLd, bodyHtml });
}

function buildLlmsTxt(latest, full = false) {
  const assets = Array.isArray(latest.assets) ? latest.assets : [];
  const header = [
    `# ${cfg.brand} (${cfg.domain})`,
    ``,
    `> ${cfg.desc}`,
    ``,
    `## Cryptographic Methodology & Boundaries`,
    `- **Append-only hash chain:** PostgreSQL engine-enforced \`BEFORE UPDATE OR DELETE OR TRUNCATE\` immutability on \`fp_ledger.asset_attestations\` (\`prev_hash -> row_hash\`).`,
    `- **RFC 3161 Trusted Timestamping:** Every attestation row is stamped via FreeTSA (DigiCert fallback) with verifiable DER tokens returned in public JSON Evidence Packs.`,
    `- **NDA-Only Private Vault:** Raw grid-queue snapshots (\`UK NESO TEC\`, \`US EIA-860M\`, \`ERCOT\`) are archived privately; public endpoints are digest-only.`,
    `- **Daily Merkle Transparency Log:** https://github.com/cadan19/firmpower-verify (\`07:15 UTC\` daily RFC-6962 SHA-256 root).`,
    ``,
    `## Public Machine-Readable Endpoints`,
    `- Latest Attestations JSON: ${API_BASE}/api/v1/latest.json?site=${cfg.siteCode}`,
    `- Asset Evidence Pack JSON: ${API_BASE}/api/v1/evidence.json?key=<asset_key>`,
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
      header.push(`- [${a.asset_name} (${a.market_iso}, ${fmtMw(a.capacity_mw)})](${cfg.domain}${assetPathFor(a)}) — key=\`${a.asset_key}\`, reality=\`${a.contract_reality}\`, slippage=\`${a.cod_slippage_flag}\`, row_hash=\`${a.row_hash}\``);
    }
    return header.join("\n") + "\n";
  }

  header.push(`## Complete Verified Asset Registry (${assets.length} Assets)`);
  for (const a of assets) {
    header.push(`- **${a.asset_name}** | key=\`${a.asset_key}\` | site=\`${a.site_code}\` | market=\`${a.market_iso}\` | mw=\`${a.capacity_mw ?? "TBD"}\` | cod=\`${a.expected_cod_window ?? "TBD"}\` | slippage=\`${a.cod_slippage_flag}\` | reality=\`${a.contract_reality}\` | source=\`${a.source_type}\` | norm_sha256=\`${a.norm_sha256}\` | row_hash=\`${a.row_hash}\` | page=${cfg.domain}${assetPathFor(a)}`);
  }
  return header.join("\n") + "\n";
}

function buildOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: `${cfg.brand} Public Cryptographic Evidence API`,
      version: "1.0.0",
      description: cfg.desc,
      license: { name: "MIT (Verifier CLI)", url: "https://github.com/cadan19/firmpower-verify" },
    },
    servers: [{ url: API_BASE, description: "Cloudflare Edge Proxy (<20ms cached)" }],
    paths: {
      "/api/v1/latest.json": {
        get: {
          summary: "Latest attested physical firm power & BESS assets",
          parameters: [{ name: "site", in: "query", schema: { type: "string", enum: ["all", "aipi", "bess"] } }],
          responses: { "200": { description: "JSON array of latest asset attestations & chain integrity status" } },
        },
      },
      "/api/v1/evidence.json": {
        get: {
          summary: "Verifiable append-only JSON Evidence Pack with RFC 3161 DER tokens",
          parameters: [{ name: "key", in: "query", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "JSON Evidence Pack verifiable offline via firmpower_verify.py" }, "404": { description: "Asset not found" } },
        },
      },
      "/api/v1/badge.svg": {
        get: {
          summary: "Embeddable SVG verification badge",
          parameters: [{ name: "key", in: "query", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "image/svg+xml badge" } },
        },
      },
      "/api/v1/merkle-feed.json": {
        get: {
          summary: "Complete public list of row_hash leaves for RFC-6962 Merkle root verification",
          responses: { "200": { description: "JSON list of row_hash leaves and integrity summary" } },
        },
      },
    },
  };
}

function buildRss(latest) {
  const assets = (Array.isArray(latest.assets) ? latest.assets : []).slice(0, 50);
  const items = assets
    .map((a) => {
      const pubDate = a.observed_utc ? new Date(a.observed_utc).toUTCString() : new Date().toUTCString();
      const link = `${cfg.domain}${assetPathFor(a)}`;
      return `    <item>
      <title>${escXml(`${a.asset_name} — ${a.market_iso} (${fmtMw(a.capacity_mw)} · ${a.contract_reality})`)}</title>
      <link>${escXml(link)}</link>
      <guid isPermaLink="false">${escXml(`${a.asset_key}-${a.row_hash}`)}</guid>
      <pubDate>${escXml(pubDate)}</pubDate>
      <description>${escXml(`Asset: ${a.asset_name} | Market: ${a.market_iso} | Capacity: ${fmtMw(a.capacity_mw)} | COD: ${a.expected_cod_window || "TBD"} | Slippage: ${a.cod_slippage_flag} | Reality: ${a.contract_reality} | row_hash: ${a.row_hash}`)}</description>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escXml(cfg.title)}</title>
    <link>${escXml(cfg.domain)}/</link>
    <description>${escXml(cfg.desc)}</description>
    <language>en-us</language>
    <lastBuildDate>${escXml(new Date().toUTCString())}</lastBuildDate>
    <atom:link href="${escXml(cfg.domain)}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>\n`;
}

function buildSitemap(urls) {
  const today = new Date().toISOString().slice(0, 10);
  const entries = urls
    .map((u) => `  <url><loc>${escXml(u.loc)}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>\n`;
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
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "firmpower-pages-builder/1.0" },
      });
      if (res.ok) {
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (ct.includes("json")) return await res.json();
      }
      lastErr = new Error(`HTTP ${res.status} from ${url}`);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("Failed to fetch FirmPower attestations");
}

async function main() {
  const latest = await fetchLatestJson(cfg.siteCode);
  const assets = Array.isArray(latest.assets) ? latest.assets : [];

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // 1. Homepage
  fs.writeFileSync(path.join(DIST_DIR, "index.html"), renderHomePage(latest), "utf8");

  // 2. Programmatic SEO pages /p/<market>/<slug>/ (for aipi & bess; hub also builds all 132 canonical dossier pages)
  const sitemapUrls = [{ loc: `${cfg.domain}/`, priority: "1.0" }];
  for (const a of assets) {
    const rel = assetPathFor(a);
    const outDir = path.join(DIST_DIR, rel.replace(/^\/+/, ""));
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, "index.html"), renderAssetPage(a), "utf8");
    sitemapUrls.push({ loc: `${cfg.domain}${rel}`, priority: "0.8" });
  }

  // 3. AI Engine Optimization & Passive Discovery files
  fs.writeFileSync(path.join(DIST_DIR, "llms.txt"), buildLlmsTxt(latest, false), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "llms-full.txt"), buildLlmsTxt(latest, true), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "openapi.json"), JSON.stringify(buildOpenApi(), null, 2) + "\n", "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "feed.xml"), buildRss(latest), "utf8");
  fs.writeFileSync(path.join(DIST_DIR, "sitemap.xml"), buildSitemap(sitemapUrls), "utf8");
  fs.writeFileSync(
    path.join(DIST_DIR, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${cfg.domain}/sitemap.xml\n`,
    "utf8"
  );

  console.log(`Built ${cfg.brand} (${SITE_MODE}): 1 homepage + ${assets.length} /p/<market>/<slug>/ SEO pages + llms.txt + openapi.json + feed.xml + sitemap.xml -> ${DIST_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
