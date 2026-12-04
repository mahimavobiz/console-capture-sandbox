// Demo Console: a small fake telephony console for testing the capture pipeline locally.
// Not a real product. No dependencies: run with `node mock-console/server.mjs`.
//
//   http://localhost:4000            login (any email, password "demo1234")
//   MOCK_VERSION=2 node ...          a "redesigned" UI: new labels, moved button, new colours
//
// Version 2 lets you check that Stagehand still finds the buttons (plain-English steps) and that
// the change check notices the new look.
import http from "node:http";

// Change this to "2" and push to main to "ship a redesign": the Demo capture workflow then
// re-records the clip and opens a pull request with the new UI. MOCK_VERSION overrides it locally.
const UI_VERSION = "1";

const PORT = Number(process.env.PORT || 4000);
const V2 = (process.env.MOCK_VERSION || UI_VERSION) === "2";
const PASSWORD = "demo1234";

const accent = V2 ? "#7c3aed" : "#e5532d";
const css = `
  *{box-sizing:border-box} body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0f1115;color:#e7e9ee}
  a{color:inherit} .top{display:flex;align-items:center;gap:16px;padding:14px 24px;border-bottom:1px solid #23262d;background:#13161b}
  .brand{font-weight:700;letter-spacing:.2px} .pill{margin-left:auto;padding:4px 10px;border:1px solid #2b2f37;border-radius:999px;font-size:13px}
  .layout{display:flex;min-height:calc(100vh - 53px)} nav{width:220px;padding:16px;border-right:1px solid #23262d;background:#12151a}
  nav a{display:block;padding:8px 10px;border-radius:8px;text-decoration:none;color:#b8bcc6} nav a.on{background:#1d2129;color:#fff}
  main{flex:1;padding:28px 36px} h1{font-size:22px;margin:0 0 6px} .sub{color:#9097a3;margin:0 0 22px}
  .card{background:#151920;border:1px solid #242934;border-radius:12px;padding:20px}
  .btn{display:inline-block;border:0;border-radius:8px;padding:9px 16px;font:600 14px system-ui;cursor:pointer;text-decoration:none;background:${accent};color:#fff}
  .btn.ghost{background:transparent;border:1px solid #333a46;color:#d6d9e0}
  table{width:100%;border-collapse:collapse} th,td{text-align:left;padding:11px 10px;border-bottom:1px solid #222731} th{color:#9097a3;font-weight:500;font-size:13px}
  label{display:block;font-size:13px;color:#9097a3;margin-bottom:6px} select,input{background:#0f1218;color:#e7e9ee;border:1px solid #2b313c;border-radius:8px;padding:9px 12px;font:14px system-ui;min-width:220px}
  .row{display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap;margin-bottom:20px} .muted{color:#9097a3}
  .login{max-width:380px;margin:12vh auto} .login .card{padding:28px} .login input{width:100%;margin-bottom:14px}
  .head{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}
`;

function shell(title, active, body) {
  const nav = [["Dashboard", "/app/dashboard"], ["Numbers", "/app/numbers"], ["Applications", "/app/applications"], ["Billing", "/app/billing"]]
    .map(([n, h]) => `<a class="${active === n ? "on" : ""}" href="${h}">${n}</a>`).join("");
  return page(title, `
    <div class="top"><span class="brand">Demo Console</span><span class="muted">Account MA_DEMO7X2K9Q</span>
      <span class="pill" data-test="balance">Balance ₹ 4,210.00</span><span class="pill">alex@example-company.com</span></div>
    <div class="layout"><nav>${nav}</nav><main>${body}</main></div>`);
}
function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title} · Demo Console</title><style>${css}</style></head><body>${body}</body></html>`;
}

const NUMBERS = {
  IN: [["+91 80 4718 2290", "Local", "₹ 500"], ["+91 22 6201 5512", "Local", "₹ 500"], ["+91 1600 410 223", "1600 series", "₹ 1,200"], ["+91 1800 309 4417", "Toll-free", "₹ 1,500"]],
  US: [["+1 415 555 0144", "Local", "$ 1.00"], ["+1 646 555 0190", "Local", "$ 1.00"], ["+1 888 555 0123", "Toll-free", "$ 2.00"]],
};

function myNumbers() {
  const buy = `<a class="btn" href="/app/numbers/buy">${V2 ? "Get a Number" : "Buy Number"}</a>`;
  return shell("Numbers", "Numbers", `
    <div class="head"><div><h1>${V2 ? "Phone numbers" : "My Numbers"}</h1><p class="sub">Numbers on your account and where they send calls.</p></div>${V2 ? "" : buy}</div>
    <div class="card"><table><tr><th>Number</th><th>Type</th><th>Sends calls to</th><th>Status</th></tr>
      <tr><td>+91 80 4718 0001</td><td>Local</td><td>Support IVR (application)</td><td>Active</td></tr>
      <tr><td>+91 22 6201 0002</td><td>Local</td><td>office-pbx (SIP trunk)</td><td>Active</td></tr></table>
      ${V2 ? `<div style="margin-top:18px">${buy}</div>` : ""}</div>`);
}

function buyPage(q) {
  const country = q.get("country") || "";
  const searched = q.has("search");
  const rows = searched && NUMBERS[country]
    ? NUMBERS[country].map(([n, t, f]) => `<tr><td>${n}</td><td>${t}</td><td>${f} / month</td><td><button class="btn ghost" type="button" disabled title="Demo only">Buy</button></td></tr>`).join("")
    : "";
  const opt = (v, l) => `<option value="${v}" ${country === v ? "selected" : ""}>${l}</option>`;
  return shell("Buy a number", "Numbers", `
    <h1>${V2 ? "Get a phone number" : "Buy a Number"}</h1><p class="sub">Search the inventory, then pick a number.</p>
    <form class="card" method="get" action="/app/numbers/buy">
      <div class="row">
        <div><label for="country">Country</label><select id="country" name="country">${opt("", "Select a country")}${opt("IN", "India")}${opt("US", "United States")}</select></div>
        <div><label for="type">Number type</label><select id="type" name="type"><option>Any</option><option>Local</option><option>Toll-free</option><option>1600 series</option></select></div>
        <input type="hidden" name="search" value="1"><button class="btn" type="submit">${V2 ? "Find numbers" : "Search"}</button>
      </div>
      ${searched ? (rows ? `<table><tr><th>Number</th><th>Type</th><th>Monthly fee</th><th></th></tr>${rows}</table>` : `<p class="muted">Choose a country to see numbers.</p>`) : `<p class="muted">Results appear here.</p>`}
    </form>`);
}

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const loggedIn = /(^|;\s*)demo_session=ok/.test(req.headers.cookie || "");
  const send = (code, html, headers = {}) => { res.writeHead(code, { "content-type": "text/html; charset=utf-8", ...headers }); res.end(html); };

  if (url.pathname === "/" || url.pathname === "/login") {
    if (req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        const f = new URLSearchParams(body);
        if (f.get("password") === PASSWORD && f.get("email")) {
          return send(302, "", { location: "/app/dashboard", "set-cookie": "demo_session=ok; Path=/; HttpOnly" });
        }
        send(401, loginPage("Wrong email or password."));
      });
      return;
    }
    return loggedIn ? send(302, "", { location: "/app/dashboard" }) : send(200, loginPage());
  }
  if (!loggedIn) return send(302, "", { location: "/login" });
  if (url.pathname === "/app/dashboard") return send(200, shell("Dashboard", "Dashboard", `<h1>Dashboard</h1><p class="sub">Welcome back.</p><div class="card">Calls today: 128 · Answer rate: 71%</div>`));
  if (url.pathname === "/app/numbers") return send(200, myNumbers());
  if (url.pathname === "/app/numbers/buy") return send(200, buyPage(url.searchParams));
  send(404, page("Not found", `<main><h1>Not found</h1><a href="/app/dashboard">Back</a></main>`));
}).listen(PORT, () => console.log(`Demo Console (version ${V2 ? 2 : 1}) on http://localhost:${PORT}  password: ${PASSWORD}`));

function loginPage(error = "") {
  return page("Sign in", `<div class="login"><div class="card"><h1>Sign in</h1><p class="sub">Demo Console</p>
    ${error ? `<p style="color:#f87171">${error}</p>` : ""}
    <form method="post" action="/login"><label for="email">Email</label><input id="email" name="email" type="email" placeholder="you@company.com">
    <label for="password">Password</label><input id="password" name="password" type="password">
    <button class="btn" type="submit" style="width:100%">Sign in</button></form></div></div>`);
}
