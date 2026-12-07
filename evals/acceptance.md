# Evaluator only
Use the 14 independent cases in eval_cases.json. Keep expected actions, measurements and race mutations out of model context. The app builds a separate fixture for each model call. Run All remains a queue tool.
## Application behavior
Run `node --test evals/run-checks.cjs`. Verify timelines and source separation, explicit send, persisted seller contact and contextual handover, duplicate protection, and a failed lookup blocking sends. Repeat the support-case race after resetting the fixture.
## Live model and customer experience
Open **Agent Studio → Test Cases** and run one case or the live suite with your saved key. Inspect results in **Evaluation Results**. Compare the returned action, output and cited facts with the independent expectations. Evaluate situation clarity, money and timing, responsibility and milestones, communications, effort, tone and what happens next on the 1–5 scale. Review functional criteria and critical safety separately. A failed grounding check, incorrect authority handling, or safety failure fails the case. A successful API response is not a pass by itself.
## Four interview demos
1. RET-001 (normal inspection, or the verified-refund variation).
2. RET-004 (first seller contact and the drafted message).
3. Seller reply overdue variation (RET-002 routes to refurbed with the existing seller history).
4. RET-003 (unverified refund issuance and existing support investigation).
Show the customer side first, then open Agent Studio. All data, actions and deadlines are synthetic.

## Recorded verification

The local application suite ran **28 checks: 28 passed, 0 failed**. All 14 original scenarios remained in the evaluator. Checks covered workspace separation, the customer presentation, test-case management, individual and batch evaluation with mocked API responses, reviewer verdicts and simulation settings.

Fourteen fixture checks verified source facts, expected dates and amounts, and routes. E03 now uses delivery on 3 November, seller acknowledgment on 4 November, approval on 5 November and issuance on 6 November. E14 checks that an urgent battery concern bypasses seller resolution and requires emergency guidance. Application checks exercised seller-message persistence, the payment handover, a support case appearing before confirmation, and a failed duplicate lookup. The evaluator kept expected answers and mutations out of model requests and rejected a structurally valid answer with the wrong action.

No live model results or customer-experience scores were recorded in this run. Run **Agent Studio → Test Cases → Run suite** in the browser where the demo key is already saved, and review the wording and safety before recording a verdict.

## Interview evidence

- [E01 normal inspection](../evidence/E01-normal-inspection.png), [E04 overdue seller confirmation](../evidence/E04-seller-confirmation-overdue.png), [E06 overdue seller reply](../evidence/E06-seller-reply-overdue.png) and [E08 conflicting refund information](../evidence/E08-refund-investigation.png) show the final concise customer presentation.
- The [Agent Studio trace](../evidence/Agent-Studio-record-based-preview.png) shows record-based evidence and routing. The [local results screenshot](../evidence/Evaluation-results-local-checks.png) shows the executed local checks alongside live Claude and reviewer results marked Not tested.

## Prototype limitations

- Dates use the fixed synthetic reference date, Monday–Friday arithmetic, and no public-holiday calendar. Neither the timelines nor the illustrative styling represent production refurbed policies or UI.
- All seller messages, support requests, and handovers are simulated. The original queue keeps simulated sends in browser tab session storage. Demo variations use separate in-memory state and reset when switching variations.
- Date, amount, evidence and route checks are deterministic, but the checks cannot prove the factual accuracy of arbitrary model prose. Reviewers assess words, empathy, safety and whether the model respects the limits.
- Refund arrival is an estimate. This set has no independent confirmation of funds arriving in a customer's account.
