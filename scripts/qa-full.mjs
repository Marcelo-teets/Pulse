import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(p, "utf8");
const exists = (p) => assert.ok(fs.existsSync(p), `missing: ${p}`);

const critical = [
  "extensions/linkedin-capture/manifest.json",
  "extensions/linkedin-capture/background.js",
  "extensions/linkedin-capture/content.js",
  "extensions/linkedin-capture/popup.js",
  "functions/linkedin/index.ts",
  "app/api/health/route.js",
  "app/api/auth/signup/route.js",
  "app/api/people/route.js",
  "app/api/companies/route.js",
  "app/api/dashboard/route.js",
  "app/api/internal/sheets-sync/route.js",
  "lib/schema.js",
  "proxy.js",
  "vercel.json",
  "scripts/build-neon-linkedin-function.mjs",
  "scripts/test-linkedin-api-bundle.mjs",
  "scripts/test-sheets-company-match.mjs",
  "lib/sheets-company-match.js",
  "migrations/004_company_linkedin_identity.sql",
  "migrations/005_login_rate_limit.sql",
  "migrations/006_quality_intelligence.sql",
  "lib/quality-core.js",
  "lib/dcm-fit.js",
  "lib/csv-safe.js",
  "lib/linkedin-identity.js",
  "lib/sheets-health.js",
  "scripts/test-sheets-health.mjs"
];
critical.push("app/api/quality/route.js","app/api/intelligence/route.js","app/api/intelligence/export/route.js","app/api/operations/retry/route.js","app/api/operations/health/route.js","app/qualidade/page.js","app/inteligencia/page.js","scripts/test-pulse-quality.mjs");
critical.forEach(exists);

const manifest = JSON.parse(read("extensions/linkedin-capture/manifest.json"));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.version, "0.9.5");
assert.ok(manifest.permissions.includes("scripting"));
assert.ok(manifest.content_scripts.some((x) => x.matches.some((m) => m.includes("linkedin.com/in/"))));

const content = read("extensions/linkedin-capture/content.js");
for (const marker of [
  "function profileTopCard()",
  "function profileName(top)",
  "function profileLocation(top)",
  "function profileHeadline(top",
  "function topCardCompany(top",
  "function currentRole(headline)",
  "__pulseLinkedinCaptureLoaded === CONTENT_VERSION"
]) assert.ok(content.includes(marker), `missing extractor marker: ${marker}`);
assert.ok(content.includes("Atividades|Activity|Experiência|Experience"), "top-card section guard missing");
assert.ok(content.includes("CEO|CFO|CTO|COO"), "job-title-as-name guard missing");
assert.ok(content.includes('if (!full_name) throw new Error'), "content extractor must fail closed without a name");
assert.ok(content.includes('if (!headline) throw new Error'), "content extractor must fail closed without a headline");
assert.ok(content.includes('if (!role.current_company) throw new Error'), "content extractor must fail closed without company name evidence");
assert.ok(content.includes("RESOLVE_COMPANY_LINK"), "href-less company resolver message missing");
assert.ok(content.includes("function resolveCompanyLink"), "href-less company resolver missing");
assert.ok(content.includes("CLICK_COMPANY_AFFILIATION"), "visible company click message missing");
assert.ok(content.includes("function clickCompanyAffiliation"), "visible company click fallback missing");
assert.ok(content.includes("attemptIndex = 0"), "ranked click retry index missing");
assert.ok(content.includes("targets.sort((a, b) => b.score - a.score)"), "click target ranking missing");
assert.ok(content.includes("target_count"), "click target observability missing");

const bg = read("extensions/linkedin-capture/background.js");
assert.ok(!bg.includes("nameFromTitle"), "unsafe tab-title name fallback must not exist");
for (const marker of [
  "sendMessageWithRetry",
  "ensureExtractor",
  "captureCompany",
  "completePerson",
  "clearDeviceAuth",
  "RETRY_OUTBOX",
  "x-pulse-device-token",
  "if(!person.full_name||!person.current_title||!person.current_company)",
  "resolveCompanyLinkFromProfile",
  "CLICK_COMPANY_AFFILIATION",
  "click?.clicked",
  "if(!companyUrl)throw new Error",
  "chrome.scripting.executeScript",
  "companyAboutUrl"
]) assert.ok(bg.includes(marker), `missing background safeguard: ${marker}`);
assert.ok(bg.includes("companyRedirectDecision(expected,identity,fallbackName,candidate.company_name)") && bg.includes("companyIdentityUrl(final.url||\"\")!==best.linkedin_url") && bg.includes('state.status==="review_blocked"') && bg.includes("function companyIdentityUrl("), "canonical LinkedIn company identity guard missing");
assert.ok(bg.includes("nome canônico da empresa"), "canonical company-name reconciliation missing");
assert.ok(bg.includes("safeEndpoint"), "API endpoint allowlist guard missing");
assert.ok(bg.includes("resolveCanonical"), "extension must resolve canonical identity before company scraping");
assert.ok(bg.includes("pulse_canonical_cache"), "canonical cache reuse path missing");
assert.ok(bg.includes("field_sources"), "capture provenance metadata missing");
assert.ok(bg.includes("Number(resolution?.confidence||0)>=95"), "low-confidence resolver matches must not drive company navigation");
assert.ok(bg.includes('candidate.protocol==="https:"&&candidate.origin===expected.origin'), "API endpoint origin pinning missing");
assert.ok(bg.includes("for(let attemptIndex=0;attemptIndex<6;attemptIndex++)"), "multiple click-target retry loop missing");
assert.ok(bg.includes("attemptIndex},2"), "click retry index is not sent to content script");

const api = read("functions/linkedin/index.ts");
assert.ok(api.includes('const VERSION = "0.8.1"'));
assert.ok(api.includes('const MIN_EXTENSION_VERSION = "0.8.9"'), "previous secure extension must remain compatible during rollout");
assert.ok(api.includes("normalizeLinkedinUrl"));
assert.ok(api.includes("request_id inválido"));
assert.ok(api.includes("findExisting(requestId)"));
assert.ok(api.includes("ON CONFLICT(linkedin_url) DO UPDATE"));
assert.ok(api.includes("ON CONFLICT(company_key) DO UPDATE"));
assert.ok(api.includes("token_hash=$1"));
assert.ok(api.includes("token_expires_at>NOW()"));
assert.ok(api.includes('current_title é obrigatório'), "server-side current_title validation missing");
assert.ok(api.includes('current_company é obrigatório'), "server-side current_company validation missing");
assert.ok(api.includes("pulse_user_people WHERE user_id=$1::bigint"), "device status counts are not owner scoped");
assert.ok(api.includes("4[0-9a-f]{3}-[89ab]"), "strict UUID v4 validation missing");
assert.ok(api.includes("async function readJsonLimited"), "bounded JSON reader missing");
assert.ok(api.includes("request.body.getReader()"), "request body must be streamed for size enforcement");
assert.ok(api.includes('readJsonLimited(request, 16_384)'), "pairing payload limit missing");
assert.ok(api.includes("readJsonLimited(request)"), "capture payload limit missing");
assert.ok(api.includes("used_by_device_id=$1"), "historical pairing ownership recovery missing");
assert.ok(api.includes('reason: "device_unowned"'), "unowned device fail-closed reason missing");
assert.ok(api.includes("owner_user_id=$2::bigint"), "device ownership self-heal update missing");
assert.ok(api.includes("normalizeLinkedinCompanyUrl"), "stable LinkedIn company URL validation missing");
assert.ok(api.includes('path === "/resolve"'), "canonical identity resolver endpoint missing");
assert.ok(api.includes("resolveCanonical"), "canonical resolver logic missing");
assert.ok(api.includes("FRESH_COMPANY_DAYS = 30"), "resolver freshness policy missing");
assert.ok(api.includes("person_linkedin_exact_company_changed"), "resolver must reject stale person-company links");
assert.ok(api.includes("company?.description") && api.includes("company?.website") && api.includes("company?.employee_count"), "cache reuse must require complete company enrichment");
assert.ok(api.includes('linkedin_url IS NULL'), "legacy company identity reconciliation missing");
assert.ok(api.includes('linkedin:'), "LinkedIn company URL must drive canonical identity");

const schema = read("lib/schema.js");
const dropDevice = schema.indexOf("DROP VIEW IF EXISTS public.linkedin_device_status");
const createDevice = schema.indexOf("CREATE VIEW public.linkedin_device_status");
const dropAudit = schema.indexOf("DROP VIEW IF EXISTS public.linkedin_api_audit_safe");
const createAudit = schema.indexOf("CREATE VIEW public.linkedin_api_audit_safe");
assert.ok(dropDevice >= 0 && createDevice > dropDevice, "device view recreation is not idempotent");
assert.ok(dropAudit >= 0 && createAudit > dropAudit, "audit view recreation is not idempotent");
assert.ok(schema.includes("pg_advisory_xact_lock"), "schema initialization is not serialized across serverless instances");
assert.ok(schema.includes("ROLLBACK"), "schema initialization rollback guard missing");
assert.ok(schema.includes("SCHEMA_VERSION = 7"), "runtime schema version missing");
assert.ok(schema.includes("pulse_schema_meta"), "runtime schema metadata table missing");
assert.ok(schema.includes("Number(current.rows[0]?.version || 0) < SCHEMA_VERSION"), "runtime schema version gate missing");
assert.ok(schema.includes("ux_linkedin_companies_linkedin_url"), "stable company LinkedIn URL unique index missing");

const authLib = read("lib/auth.js");
assert.ok(authLib.includes("DELETE FROM public.pulse_sessions WHERE expires_at <= NOW() OR revoked_at IS NOT NULL"), "stale session cleanup missing");

const loginRoute = read("app/api/auth/login/route.js");
assert.ok(loginRoute.includes("pulse_login_attempts"), "persistent login throttling missing");
assert.ok(loginRoute.includes("status: 429"), "login throttling must return HTTP 429");
assert.ok(loginRoute.includes('"retry-after": "900"'), "login throttle retry hint missing");
assert.ok(loginRoute.includes("failures + 1"), "login failure counter missing");

const signupRoute = read("app/api/auth/signup/route.js");
assert.ok(!signupRoute.includes("masterCount"), "first signup must never auto-promote to master");
assert.ok(signupRoute.includes('PULSE_ALLOW_PUBLIC_SIGNUP === "true"'), "public signup must be explicitly enabled");
assert.ok(signupRoute.includes("isBootstrapMaster"), "safe master bootstrap path missing");
assert.ok(signupRoute.includes("Cadastro público desativado"), "closed-by-default signup guard missing");

const companiesRoute = read("app/api/companies/route.js");
assert.ok(companiesRoute.includes("pulse_user_people"), "company people_count must be scoped to the authenticated user");
assert.ok(companiesRoute.includes("peopleCountSql"), "company people_count scoping expression missing");

const pageShell = read("app/components/PageShell.js");
assert.ok(pageShell.includes('if (!payload.authenticated)'), "expired-session redirect missing from PageShell");
assert.ok(pageShell.includes('window.location.href = "/auth"'), "PageShell login redirect missing");
assert.ok(pageShell.includes('["Operação", "◫", "/operacao", "master"]'), "Operations navigation must be master-only");

const authPage = read("app/auth/page.js");
assert.ok(authPage.includes('fetch("/api/auth/me"'), "auth page must verify the session");
assert.ok(authPage.includes("router.replace"), "verified-session redirect missing");
assert.ok(authPage.includes("signupEnabled"), "signup visibility guard missing");

const usersPage = read("app/usuarios/page.js");
assert.ok(usersPage.includes("response.status === 403"), "user admin page must handle forbidden access");
assert.ok(usersPage.includes("finally"), "user admin loading state must recover after failures");

for (const page of ["app/pessoas/page.js", "app/empresas/page.js", "app/sincronizacao/page.js", "app/page.js"]) {
  const source = read(page);
  assert.ok(source.includes("response.status === 401"), `${page} must redirect expired sessions before consuming API payloads`);
  assert.ok(source.includes("if (!response.ok)"), `${page} must handle non-success API responses`);
  assert.ok(source.includes("catch"), `${page} must handle network failures`);
}
assert.ok(read("app/pessoas/page.js").includes("Array.isArray(payload.items)"), "people page must preserve a safe items array");
assert.ok(read("app/empresas/page.js").includes("Array.isArray(payload.items)"), "companies page must preserve a safe items array");
assert.ok(read("app/sincronizacao/page.js").includes("Array.isArray(payload.items)"), "sync page must preserve a safe items array");
assert.ok(read("app/page.js").includes("Array.isArray(payload.people)"), "dashboard must preserve safe collection shapes");

const configPage = read("app/configuracao/page.js");
assert.ok(configPage.includes("if (!response.ok || !payload.code)"), "pairing UI must surface backend failures");
assert.ok(configPage.includes("finally"), "pairing UI loading state must always recover");

const qualityRoute = read("app/api/quality/route.js");
assert.ok(qualityRoute.includes("DISTINCT ON (linkedin_url)"), "QA sample must contain distinct LinkedIn people");
assert.ok(qualityRoute.includes("captureIds=captures.rows.map"), "QA must select current capture IDs before reading reviews");
assert.ok(qualityRoute.includes("r.capture_id=ANY($1::bigint[])"), "Historical reviews must not approve new profile recaptures");
assert.ok(qualityRoute.includes("reviewValuePresent(field,snapshot.rows[0][field])"), "Blank fields must never be reviewed as correct");
assert.ok(qualityRoute.includes("newer.captured_at,newer.id") && qualityRoute.includes("status:409"), "Stale captures must be rejected by the POST endpoint");
assert.ok(read("lib/quality-core.js").includes("export function reviewValuePresent("), "Missing factual evidence validation utility");
const operationsPage = read("app/operacao/page.js");
assert.ok(operationsPage.includes("response.status === 403"), "operations page must handle forbidden access");

const peopleApi = read("app/api/people/route.js");
const companiesApi = read("app/api/companies/route.js");
for (const [name, code] of [["people", peopleApi], ["companies", companiesApi]]) {
  assert.ok(code.includes("OFFSET ${offsetRef}"), name + " SQL must support pagination");
  assert.ok(code.includes("Number.isFinite(rawLimit)"), name + " must reject invalid page-size input");
  assert.ok(code.includes("Number.isSafeInteger(rawPage)"), name + " must reject invalid page input");
}
for (const pageFile of ["app/pessoas/page.js", "app/empresas/page.js"]) {
  const code = read(pageFile);
  assert.ok(code.includes("&page="), pageFile + " must load paginated results");
  assert.ok(code.includes("Página {page} de"), pageFile + " must show page navigation");
}
assert.ok(read("app/operacao/page.js").includes("Atualização necessária"), "Old Chrome versions must be visible in operations UI");
const healthRoute = read("app/api/operations/health/route.js");
assert.ok(healthRoute.includes("inspectSheetsConnection"), "Operations endpoint must query real Sheets connectivity rather than infer from empty queue");
assert.ok(read("app/operacao/page.js").includes("Google Sheets API desabilitada"), "Operations UI must explain disabled Sheets API");
const worker = read("app/api/internal/sheets-sync/route.js");
for (const marker of [
  "FOR UPDATE SKIP LOCKED",
  "status='processing'",
  "markSynced",
  "markError",
  'Operação!B2:B12',
  "api_failures_24h",
  "LINKEDIN_API_VERSION",
  "NOW() - INTERVAL '15 minutes'",
  'getValues(token, "Pessoas!A2:H")',
  'getValues(token, "Empresas!A2:H")',
  'getValues(token, "Capturas!A2:A")',
  "existingCaptureIds",
  "company_linkedin_url",
  "findCompanySheetRow",
  'const LINKEDIN_API_VERSION = "0.8.1"',
  "metricsUpdated: true"
]) assert.ok(worker.includes(marker), `missing Sheets worker invariant: ${marker}`);
assert.ok(!worker.includes("companyRowByName"), "Unsafe name-only Sheets matching must be retired");
const sheetMatch = read("lib/sheets-company-match.js");
assert.ok(sheetMatch.includes("companyLinkedinKey"), "Canonical company matcher missing");
assert.ok(sheetMatch.includes("legacy.length !== 1"), "Ambiguous legacy company matcher must be fail-closed");
assert.ok(worker.includes("fetchWithTimeout"), "Google API calls must be bounded by timeouts");
assert.ok(worker.includes("AbortSignal.timeout"), "Google API timeout signal missing");
const emptyQueuePos = worker.indexOf("if (!ids.length)");
const metricsPos = worker.indexOf("await updateOperationalMetrics(database, token)", emptyQueuePos);
assert.ok(emptyQueuePos >= 0 && metricsPos > emptyQueuePos, "empty queue must still refresh operational metrics");

const nextConfig = read("next.config.mjs");
for (const header of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]) {
  assert.ok(nextConfig.includes(header), `missing security header: ${header}`);
}

const health = read("app/api/health/route.js");
assert.ok((health.match(/status: 503/g) || []).length >= 2, "degraded health checks must return HTTP 503");

const proxy = read("proxy.js");
for (const path of ["/auth","/api/auth/login","/api/auth/signup","/api/health","/api/internal/sheets-sync"]) {
  assert.ok(proxy.includes(`"${path}"`), `public path missing: ${path}`);
}
assert.ok(proxy.includes('request.cookies.has("pulse_session")'));
assert.ok(proxy.includes('const isApi = pathname.startsWith("/api/")'), "API pass-through guard missing");
assert.ok(proxy.includes("if (isApi)"), "API routes must reach their own 401/403 handlers");
assert.ok(!proxy.includes('pathname === "/auth" && hasSession'), "proxy must not redirect /auth based only on stale cookie presence");

const vercel = JSON.parse(read("vercel.json"));
assert.ok(Array.isArray(vercel.crons) && vercel.crons.length === 1);
assert.equal(vercel.crons[0].path, "/api/internal/sheets-sync");
assert.equal(vercel.crons[0].schedule, "0 9 * * *");
assert.equal(vercel.installCommand, "npm ci --no-audit --no-fund");

const neonBuilder = read("scripts/build-neon-linkedin-function.mjs");
assert.ok(neonBuilder.includes("esbuild@0.25.10"), "Neon function bundler must pin esbuild");
assert.ok(neonBuilder.includes("--target=node24"), "Neon function target must be Node 24");
assert.ok(neonBuilder.includes("pulse-linkedin-api-v0.8.1.zip"), "Neon function artifact version mismatch");

const fullQa = read(".github/workflows/full-qa.yml");
assert.ok(fullQa.includes("Bundle Neon LinkedIn Function"), "Full QA must compile Neon Function");
assert.ok(fullQa.includes("Bundled LinkedIn API end-to-end"), "Full QA must execute the bundled LinkedIn API against Postgres");
assert.ok(fullQa.includes("pulse-linkedin-api-v0.8.1"), "Full QA must publish Neon Function artifact");
assert.ok(fullQa.includes("node scripts/test-linkedin-outbox.mjs"), "Missing outbox regression suite in Full QA");
assert.ok(fullQa.includes("path: dist/linkedin-capture/**"), "extension artifact must expose manifest at archive root");
assert.ok(!fullQa.includes("zip -r pulse-linkedin-capture"), "extension artifact must not be nested in a second ZIP");

const readme = read("README.md");
assert.ok(readme.includes("1x por dia às 09:00 UTC"), "README cron schedule is stale");

const forbidden = [
  "-----BEGIN PRIVATE KEY-----",
  "sk_live_",
  "AIzaSy"
];
const scanFiles = critical.concat(["README.md",".env.example","extensions/linkedin-capture/README.md","docs/linkedin-capture-architecture.md"]);
for (const file of scanFiles) {
  const data = read(file);
  for (const token of forbidden) assert.ok(!data.includes(token), `possible secret leaked in ${file}: ${token}`);
}

const extensionReadme = read("extensions/linkedin-capture/README.md");
assert.ok(extensionReadme.includes("v0.9.5"), "extension README version is stale");
const architecture = read("docs/linkedin-capture-architecture.md");
assert.ok(architecture.includes("v0.9.5"), "architecture extension version is stale");
assert.ok(architecture.includes("API v0.8.1"), "architecture API version is stale");

console.log("Pulse full structural QA: OK");
