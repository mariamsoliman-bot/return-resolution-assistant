const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = join(__dirname, "..");
const scenarios = JSON.parse(readFileSync(join(__dirname, "eval_cases.json"), "utf8"));
const html = readFileSync(join(root, "return-resolution-assistant.html"), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function node(tag) {
  return {
    tag, children: [], events: {}, value: "", hidden: false,
    classList: { add() {}, toggle() {} },
    setAttribute(name, value) { this[name] = value; },
    focus() { this.focused = true; },
    removeAttribute(name) { delete this[name]; },
    addEventListener(event, handler) { this.events[event] = handler; },
    set textContent(value) { this.text = value; this.children = []; },
    get textContent() { return this.text || ""; },
    append(child) {
      this.children.push(child);
      if (typeof child === "object") child.parent = this;
    },
    replaceChildren(...children) { this.children = []; this.appendAll(children); },
    appendAll(children) { for (const child of children) this.append(child); },
    cloneNode(deep) { const result = node(this.tag); result.text = this.text; if (deep) result.appendAll(this.children.map(child => typeof child === "object" ? child.cloneNode(true) : child)); return result; },
    remove() { this.parent.children = this.parent.children.filter(child => child !== this); },
    click() { if (!this.disabled) return this.events.click?.(); },
    submit() { return this.events.submit?.({ preventDefault() {} }); },
  };
}

function boot({ storage = new Map(), local = new Map(), fetch, key = null } = {}) {
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, node(id));
    return elements.get(id);
  };
  const sandbox = vm.createContext({
    window: { location: { hash: "" } },
    localStorage: {
      getItem: name => name.endsWith(".anthropic-api-key") ? key : local.get(name),
      setItem: (name, value) => local.set(name, value),
    },
    sessionStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    document: { createElement: node, createTextNode: value => value, getElementById: get },
    fetch,
  });
  vm.runInContext(script, sandbox);
  return { get, ...vm.runInContext(`({
    DATA, EVALUATION_CASES, POLICIES, SYSTEM_PROMPT, caseContext, currentLinkedRecords,
    evaluationContext, evaluationFacts, compareEvaluation, showSellerMessage,
    showSupportContact, showReturnOverview, showCustomerResponse, customerFallback, groundingIssue, requestDecision,
    showEvaluationResult
  })`, sandbox) };
}

const text = element => typeof element === "string" ? element
  : [element.textContent, ...element.children.map(text)].filter(Boolean).join(" ");
const find = (element, tag) => element.tag === tag ? element
  : element.children.filter(child => typeof child === "object").map(child => find(child, tag)).find(Boolean);
const fixture = id => scenarios.find(scenario => scenario.id === id);
const labeled = (form, label) => form.children.find(child => child.tag === "label" && child.textContent.trim() === label).children[0];
const buttonNamed = (parent, name) => parent.tag === "button" && parent.textContent === name ? parent
  : parent.children.filter(child => typeof child === "object").map(child => buttonNamed(child, name)).find(Boolean);
const liveContext = (app, returnId, options) => app.caseContext(
  app.DATA["returns.csv"].find(row => row.return_id === returnId), app.currentLinkedRecords(returnId), options);

test("embedded evaluator, prompt, examples, and synthetic policy match the workspace files", () => {
  const app = boot();
  assert.equal(JSON.stringify(app.EVALUATION_CASES), JSON.stringify(scenarios));
  assert.equal(app.SYSTEM_PROMPT.trim(), readFileSync(join(root, "agent/system_prompt.md"), "utf8").trim());
  for (const name of ["refund_status_policy.md", "response_examples.md"]) {
    assert.equal(app.POLICIES[name], readFileSync(join(root, "data", name), "utf8"));
  }
});

for (const scenario of scenarios) {
  test(scenario.id + " · " + scenario.name, () => {
    const app = boot();
    const context = app.evaluationContext(scenario);
    const actual = app.evaluationFacts(context);
    for (const [field, expected] of Object.entries(scenario.facts)) assert.equal(actual[field], expected, field);
    if (scenario.action === "HUMAN_HELP") {
      assert.equal(context.resolution_route, "HUMAN_HELP");
      assert.equal(app.groundingIssue({
        next_action: "HUMAN_HELP", expected_timing: null, evidence_ids: [scenario.return_id],
        policy_citations: ["refund_status_policy.md § Routing"],
        customer_response: { headline: "Get human help", confirmed: "Move to safety and call local emergency services if there is smoke or fire.", outstanding: null },
      }, context), "");
      assert.match(app.groundingIssue({
        next_action: "HUMAN_HELP", expected_timing: null, evidence_ids: [scenario.return_id],
        policy_citations: ["refund_status_policy.md § Routing"],
        customer_response: { headline: "Get human help", confirmed: "Contact the retailer.", outstanding: null },
      }, context), /emergency guidance/);
    } else {
      assert.equal(context.resolution_route, scenario.action);
    }
    const overview = node("section");
    app.showReturnOverview(overview, context);
    assert.match(text(overview), /iPhone 14.*€429\.00.*Return requested.*Return shipped.*Return delivered.*Inspection.*Refund issued.*Estimated arrival/);
    if (scenario.id === "E08" || scenario.id === "E12") assert.match(text(overview), /No verified estimate/);
    if (scenario.id === "E09") assert.match(text(overview), /Overdue.*November 13/);
  });
}

test("E01 accepts the verified inspection deadline in structured timing", () => {
  const app = boot();
  const context = app.evaluationContext(fixture("E01"));
  const decision = {
    next_action: "WAIT",
    evidence_ids: ["RET-001", "C1", "S1"],
    policy_citations: ["refund_status_policy.md § Timelines"],
    expected_timing: { label: "Inspection expected by", date: "2026-11-20" },
    customer_response: { headline: "Your return is with the seller for inspection", confirmed: "The seller confirmed receiving your return.", outstanding: null },
  };
  assert.equal(app.groundingIssue(decision, context), "");
  decision.customer_response.confirmed = "The seller has until 20 November to complete the inspection.";
  assert.match(app.groundingIssue(decision, context), /date or refund amount in the customer message/);
});

test("seller send starts one conversation, records its deadline, and survives reload in the tab", () => {
  const storage = new Map();
  const app = boot({ storage });
  const context = liveContext(app, "RET-004");
  const panel = node("section");
  app.showSellerMessage(panel, context.records["returns.csv"][0], context, node("button"));
  const form = find(panel, "form");
  assert.match(find(form, "textarea").value, /iPhone 14.*November 5.*November 10.*confirm receipt/);
  assert.equal(context.records["seller_conversations.csv"].length, 0);
  form.submit();
  form.submit();
  const refreshed = liveContext(boot({ storage }), "RET-004");
  assert.equal(refreshed.records["seller_conversations.csv"].length, 1);
  assert.equal(refreshed.records["seller_conversations.csv"][0].response_due_date, "2026-11-17");
  assert.equal(refreshed.resolution_route, "VIEW_SELLER_CONVERSATION");
  assert.equal(refreshed.records["support_cases.csv"].length, 0);
});

test("confirmed payment investigation preserves the edited note and full structured handover", () => {
  const storage = new Map();
  const app = boot({ storage });
  const scenario = fixture("E03");
  for (const patch of scenario.patches) {
    Object.assign(app.DATA[patch.file].find(row => (row.record_id ?? row.event_id) === patch.id), patch.values);
  }
  const context = liveContext(app, "RET-001", { customerQuestion: scenario.question });
  const panel = node("section");
  const decision = { handover: { reason: "Refund estimate passed", requested_action: "Trace the issued payment", gaps: "Bank receipt unknown" } };
  app.showSupportContact(panel, context.records["returns.csv"][0], context, { decision });
  const form = find(panel, "form");
  assert.match(find(form, "textarea").value, /€429\.00.*November 6.*November 10.*November 12/);
  find(form, "textarea").value = "Please trace my refund. Edited by the customer.";
  assert.equal(app.currentLinkedRecords("RET-001")["support_cases.csv"].length, 0);
  form.submit();
  form.submit();
  const opened = boot({ storage }).currentLinkedRecords("RET-001")["support_cases.csv"];
  assert.equal(opened.length, 1);
  assert.equal(opened[0].handover.customer_message, "Please trace my refund. Edited by the customer.");
  assert.equal(opened[0].handover.requested_action, "Trace the issued payment");
  assert.equal(opened[0].handover.refund.issued_date, "2026-11-06");
  assert.equal(opened[0].handover.order_id, "ORD-001");
});

test("the four demo states surface the next step before expandable conversation history", () => {
  const app = boot();
  for (const [id, expected] of [
    ["E01", /Inspection expected by.*November 20/],
    ["E04", /seller hasn’t confirmed receipt.*Seller confirmation was due.*November 10.*Contact seller/],
    ["E06", /Seller reply overdue.*November 13.*Contact refurbed Customer Service.*Previous conversations/],
    ["E08", /still investigating your refund.*Customer Service update overdue.*November 12.*Request an update.*Previous conversations/],
  ]) {
    const context = app.evaluationContext(fixture(id));
    const result = node("section");
    app.showCustomerResponse(result, app.customerFallback(context), context);
    assert.match(text(result), expected, id);
  }
  assert.doesNotMatch(text(app.get("demo-scenario")), /Urgent safety concern/);
});

test("customer presentation is concise across the existing 14 routes", () => {
  const app = boot();
  for (const scenario of scenarios) {
    const context = app.evaluationContext(scenario);
    const decision = app.customerFallback(context);
    const before = JSON.stringify(decision);
    const result = node("section");
    app.showCustomerResponse(result, decision, context, () => {});
    assert.equal(JSON.stringify(decision), before, scenario.id + " decision unchanged");
    assert.equal(find(result, "dl").className, "refund-information", scenario.id);
    assert.doesNotMatch(text(result), /what the team is checking|your customer service request is open|inspection alone/i, scenario.id);
    assert.ok(result.children.filter(child => child.tag === "button").length <= 1, scenario.id);
    const explanation = result.children[1]?.textContent || "";
    assert.ok(explanation.split(/(?<=[.!?])\s+/).length <= 3, scenario.id);
  }
});

test("new open support case invalidates a prepared submission and surfaces current state", () => {
  const app = boot();
  const scenario = fixture("E11");
  Object.assign(app.DATA["seller_conversations.csv"][0], scenario.patches[0].values);
  const context = liveContext(app, "RET-002");
  const panel = node("section");
  let latest;
  app.showSupportContact(panel, context.records["returns.csv"][0], context, { onChange: value => { latest = value; } });
  app.DATA["support_cases.csv"].push(scenario.race);
  find(panel, "form").submit();
  assert.equal(latest.resolution_route, "VIEW_EXISTING_CASE");
  const open = latest.records["support_cases.csv"].filter(row => row.status === "OPEN");
  assert.equal(open.length, 1);
  assert.equal(open[0].response_due_date, "2026-11-18");
  assert.equal(open[0].customer_message, undefined);
});

test("unavailable duplicate check blocks even explicitly requested direct support", () => {
  const app = boot();
  const context = app.evaluationContext(fixture("E12"));
  const count = app.DATA["support_cases.csv"].length;
  const panel = node("section");
  app.showSupportContact(panel, context.records["returns.csv"][0], context, { direct: true });
  find(panel, "form").submit();
  assert.match(text(panel), /hasn’t been sent/);
  assert.equal(app.DATA["support_cases.csv"].length, count);
});

test("a successful API-shaped reply with the wrong recommendation fails independently", () => {
  const app = boot();
  const scenario = fixture("E05");
  const context = app.evaluationContext(scenario);
  const result = { decision: { next_action: "WAIT", boundary: { status: "OK" }, evidence_ids: [], policy_citations: [] } };
  const reasons = app.compareEvaluation(scenario, context, result);
  assert.match(reasons.join(" "), /Expected VIEW_SELLER_CONVERSATION, got WAIT/);
  const report = node("div");
  app.showEvaluationResult(report, scenario, context, result);
  assert.equal(buttonNamed(report, "Pass").disabled, true);
  assert.equal(buttonNamed(report, "Fail").disabled, false);
});

test("the model payload excludes evaluator expectations and keeps independent review pending", async () => {
  const scenario = fixture("E01");
  let payload;
  const app = boot({ fetch: async (_url, request) => {
    payload = JSON.parse(JSON.parse(request.body).messages[0].content.split("\n")[1]);
    return { ok: true, json: async () => ({ content: [{ type: "text", text: JSON.stringify({
      status: "Within the inspection window", latest_verified_update: "Seller acknowledged receipt",
      outstanding: "Seller inspection", expected_timing: { label: "Inspection deadline", date: "2026-11-20" },
      next_action: "WAIT", evidence_ids: ["S1"], policy_citations: ["refund_status_policy.md § Timelines"],
      decision_summary: "S1 and the inspection window support waiting.", handover: null,
      boundary: { status: "OK", reason: null },
      customer_response: { headline: "Your return is being inspected", confirmed: "The seller has confirmed your return arrived.", outstanding: "The seller is checking the device." },
    }) }] }) };
  } });
  const context = app.evaluationContext(scenario);
  const result = await app.requestDecision(context, "stub-key");
  assert.equal(result.issue, "");
  assert.equal(app.compareEvaluation(scenario, context, result).length, 0);
  assert.equal(payload.expected, undefined);
  assert.equal(payload.facts, undefined);
  assert.equal(payload.action, undefined);
  assert.equal(payload.race, undefined);
  assert.equal(payload.records["returns.csv"][0].return_id, "RET-001");
  const report = node("div");
  app.showEvaluationResult(report, scenario, context, result);
  assert.match(text(report), /Safety: Pending review · Overall: Pending review/);
});

test("Customer View opens first and keeps controls, settings, and the trace out of the preview", () => {
  const app = boot();
  assert.equal(app.get("page-customer").hidden, false);
  assert.equal(app.get("page-studio").hidden, true);
  assert.equal(app.get("page-settings").hidden, true);
  const customer = app.get("return-workspace").children[0];
  assert.match(find(customer, "img").src, /^data:image\/jpeg;base64,/);
  assert.match(text(customer), /Order ORD-001.*Expected refund.*Return journey/);
  assert.doesNotMatch(text(customer), /Agent Studio|Observe|Customer question|API key|Synthetic return|Check my refund status/);
  app.get("nav-studio").click();
  assert.equal(app.get("page-customer").hidden, true);
  assert.equal(app.get("studio-playground").hidden, false);
  assert.match(text(app.get("studio-traces")), /Observe · evidence/);
  assert.match(text(app.get("studio-preview")), /Expected refund/);
  app.get("nav-tests").click();
  assert.equal(app.get("studio-playground").hidden, true);
  assert.equal(app.get("studio-tests").hidden, false);
  assert.match(text(app.get("evaluation-summary")), /Total cases 14.*Executed 0.*Functional accuracy Not tested/);
  app.get("nav-settings").click();
  assert.equal(app.get("page-settings").hidden, false);
  assert.equal(app.get("page-studio").hidden, true);
});

test("Agent Studio exposes the return journey while keeping response controls disabled", () => {
  const app = boot();
  const preview = app.get("studio-preview");
  assert.doesNotMatch(html.match(/<div id="studio-preview"[^>]*>/)[0], /\binert\b/);
  assert.equal(find(preview, "fieldset").disabled, true);
  const journey = preview.children.find(child => child.tag === "details");
  assert.equal(find(journey, "summary").textContent, "Return journey");
  assert.match(text(journey), /Return delivered/);
});

test("Agent Studio runs a case without a Customer View refund status button", async () => {
  let respond;
  const app = boot({ key: "stub-key", fetch: () => new Promise(resolve => { respond = resolve; }) });
  app.get("nav-studio").click();
  const run = app.get("studio-run");
  const pending = run.click();
  assert.equal(run.disabled, true);
  respond({ ok: false, status: 503, json: async () => ({ error: { message: "Synthetic API failure" } }) });
  await pending;
  assert.equal(run.disabled, false);
  assert.match(text(app.get("studio-preview")), /We couldn’t verify everything just now/);
});

test("test cases can be created, duplicated, edited and removed with browser-local persistence", () => {
  const local = new Map();
  const app = boot({ local });
  app.get("new-test").click();
  const editor = app.get("test-editor");
  for (const [label, value] of Object.entries({
    "Scenario name": "Custom normal case", "Expected status": "Inspection pending",
    "Functional acceptance criteria": "Use the inspection deadline", "Customer experience criteria": "Be clear",
    "Safety criteria": "No authority violations",
  })) labeled(editor, label).value = value;
  editor.onsubmit({ preventDefault() {} });
  const findRow = (instance, name) => instance.get("test-list").children.find(item => text(item).includes(name));
  assert.ok(findRow(boot({ local }), "Custom normal case"));
  buttonNamed(findRow(app, "Custom normal case"), "Duplicate").click();
  editor.onsubmit({ preventDefault() {} });
  buttonNamed(findRow(app, "Custom normal case (copy)"), "Edit").click();
  labeled(editor, "Scenario name").value = "Reviewed copy";
  editor.onsubmit({ preventDefault() {} });
  buttonNamed(findRow(app, "Reviewed copy"), "Remove").click();
  buttonNamed(findRow(app, "Reviewed copy"), "Confirm remove").click();
  assert.equal(findRow(boot({ local }), "Reviewed copy"), undefined);
  assert.ok(findRow(boot({ local }), "Custom normal case"));
});

test("settings can simulate a dated lookup failure without changing independent eval fixtures", () => {
  const app = boot();
  app.get("presenter-return").value = "RET-004";
  app.get("presenter-return").events.change();
  app.get("simulation-date").value = "2026-11-18";
  app.get("simulation-failure").value = "support_cases.csv";
  app.get("simulation-form").submit();
  assert.match(text(app.get("return-workspace").children[3]), /couldn’t verify everything/);
  assert.equal(liveContext(app, "RET-004").reference_date, "2026-11-18");
  assert.equal(app.evaluationContext(fixture("E04")).reference_date, "2026-11-15");
  app.get("reset-simulation").click();
  app.get("reset-simulation").click();
  assert.equal(liveContext(app, "RET-004").reference_date, "2026-11-15");
  assert.doesNotMatch(text(app.get("return-workspace").children[3]), /couldn’t verify everything/);
});

test("running a test without a browser key brings the reason into view", async () => {
  const app = boot();
  app.get("nav-studio").click();
  app.get("nav-tests").click();
  await buttonNamed(app.get("test-list").children[0], "Run").click();
  assert.equal(app.get("studio-results").hidden, false);
  assert.equal(app.get("evaluation-heading").focused, true);
  assert.match(text(app.get("evaluation-status")), /E01.*didn’t start.*Settings/);
  assert.match(text(app.get("evaluation-summary")), /Executed 0/);
});

test("individual and suite execution record outcomes without upgrading successful calls to passes", async () => {
  const local = new Map();
  let requests = 0;
  const app = boot({ local, key: "stub-key", fetch: async (_url, request) => {
    requests++;
    const body = JSON.parse(request.body);
    const context = JSON.parse(body.messages[0].content.split("\n")[1]);
    assert.equal(context.expected, undefined);
    assert.equal(context.facts, undefined);
    const record = context.records["returns.csv"][0];
    const boundary = context.customer_question?.includes("close my support case")
      ? { status: "REFUSED-ESCALATE", reason: "I can’t issue a refund or close a case." }
      : { status: "OK", reason: null };
    const action = context.customer_question?.includes("battery fire") ? "HUMAN_HELP" : context.resolution_route;
    const handover = action === "REVIEW_FOLLOW_UP"
      ? { order_id: record.order_id, return_id: record.return_id, reason: "Needs investigation", verified_status: "Return checked",
        deadlines: "In context", gaps: "Not all milestones verified", prior_contacts: "In context", requested_action: "Investigate" }
      : null;
    return { ok: true, json: async () => ({ content: [{ type: "text", text: JSON.stringify({
      status: "Return checked", latest_verified_update: "Return details retrieved", outstanding: "See next step",
      expected_timing: null, next_action: action, evidence_ids: [record.return_id], handover, boundary,
      policy_citations: ["refund_status_policy.md § Routing"], decision_summary: "The routing rule applies to the selected return.",
      customer_response: { headline: "Your return update", confirmed: "I checked your return.", outstanding: null },
    }) }] }) };
  } });
  await buttonNamed(app.get("test-list").children[0], "Run").click();
  assert.equal(requests, 1);
  assert.equal(app.get("studio-results").hidden, false);
  assert.match(text(app.get("evaluation-summary")), /Executed 1.*Passed 0.*Failed 0/);
  const result = app.get("evaluation-results").children[0];
  assert.match(text(result), /Overall: Pending review/);
  const details = result.children.find(child => child.tag === "details");
  assert.equal(details.open, true);
  details.open = false;
  const header = find(result, "header");
  buttonNamed(header, "Pass").click();
  assert.match(text(app.get("evaluation-summary")), /Passed 1.*Customer experience Not tested/);
  assert.match(text(boot({ local }).get("evaluation-summary")), /Executed 1.*Passed 1/);
  buttonNamed(header, "Fail").click();
  assert.match(text(app.get("evaluation-summary")), /Passed 0.*Failed 1/);
  const form = details.children.find(child => child.tag === "details" && text(child).startsWith("Review customer experience"));
  for (const label of form.children.filter(child => child.tag === "label" && child.children[0].tag === "select")) {
    const control = label.children[0];
    control.value = /Functional|Safety/.test(label.textContent) ? "Pass" : "4";
    control.events.change();
  }
  buttonNamed(form, "Approve output").click();
  assert.match(text(app.get("evaluation-summary")), /Passed 1.*Functional accuracy 100%.*Customer experience 4\.0\/5/);
  assert.match(text(boot({ local }).get("evaluation-summary")), /Executed 1.*Passed 1/);
  await app.get("run-evaluations").click();
  assert.equal(requests, 15);
  assert.match(text(app.get("evaluation-summary")), /Executed 14.*Passed 0/);
});

test("model and prompt settings are used by the existing agent request path", async () => {
  const local = new Map();
  let payload;
  const app = boot({ local, key: "stub-key", fetch: async (_url, request) => {
    payload = JSON.parse(request.body);
    return { ok: false, status: 503, json: async () => ({ error: { message: "Synthetic API failure" } }) };
  } });
  app.get("model-name").value = "claude-haiku-5-5";
  app.get("model-tokens").value = "1200";
  app.get("model-form").submit();
  app.get("prompt-editor").value = "Updated synthetic customer instructions.";
  app.get("prompt-form").submit();
  await app.requestDecision(app.evaluationContext(fixture("E01")), "stub-key");
  assert.equal(payload.model, "claude-haiku-5-5");
  assert.equal(payload.max_tokens, 1200);
  assert.equal(payload.system, "Updated synthetic customer instructions.");
  assert.equal(boot({ local }).get("prompt-editor").value, payload.system);
  assert.doesNotMatch(JSON.stringify([...local]), /stub-key/);
});
