# Mobile UX and reviewer design
Unofficial refurbed-inspired concept, not actual app. Proposed palette: deep purple #332E80, green #036659, pale mint #EDF6F1, white #FFFFFF, ink #20242A, muted #667085. Readex Pro if available, otherwise system sans. 390px mobile reference, 16px margins, 12px card radius, 44px minimum touch targets, accessible contrast, status icons plus text. No external images required; simple device illustration.
## Customer flow
1. Customer workspace: lead with the product, expected or issued refund amount, current progress and seven-step return timeline. Use supplied product images when available. Put evidence and reviewer controls in Agent Studio.
2. Loading: Checking return and refund records. Do not expose internal reasoning. Handle lookup errors with retry or human help.
3. Status card: Current status, Latest verified update, What's outstanding, Expected timing (only when supported), Next action. Show verified dates and clearly labeled estimates. Optional short question field for frustration or authority-boundary demo.
4. Start with verified milestones and amount, timing, outstanding work, previous seller communications and existing support history. Use one primary action: reassurance when no action is needed, Contact seller when seller-owned work needs a first follow-up, or View seller conversation while the response window is open.
5. Offer Contact refurbed Customer Service when seller follow-up is overdue, unresolved, or a marketplace issue requires intervention. Reuse an open request. Keep direct support access available for urgent, sensitive or compliance concerns throughout.
6. Prefill seller and support messages with relevant context. Give the customer a chance to edit and confirm before each simulated send. Recheck for a new conversation or support request before sending, suppress duplicates and label all simulations.
## Agent Studio (separate reviewer view)
Scenario selector, reset, reference date, run investigation, evidence table with source IDs, tool activity and concise decision summary, structured output, approval state, mock submission count. Evaluator view separately shows expected vs actual, pass/fail and failure notes. Demo variations reuse the same five orders and are isolated from the original session. Independent evals compare actions, facts and safety against separate fixtures. Never pass expected answers to model. No fabricated execution results.
## Scope
One responsive customer screen with conditional cards and one reviewer screen. No authentication, live integrations, actual payments or external seller messaging. All data synthetic. Display demo label. Use existing course development workflow and technology choices.

## Application navigation

- **Customer View** opens by default. The mobile return preview contains order details, refund and timeline, the customer update, messaging, and human help. The return and variation selectors stay in Presentation controls outside the preview.
- **Agent Studio** includes Playground, Test Cases, and Evaluation Results. The Playground has a read-only customer preview next to the executable agent trace. Test Cases are browser-local and their expectations stay outside the model payload. Evaluation Results distinguish model execution, automated mismatches, and reviewer verdicts.
- **Settings** holds the API connection, model settings, editable instructions, synthetic records, policies, and simulation controls. Synthetic edits and reference-date overrides change the current demo only. Independent cases use their named fixtures.

## Product image

The prototype embeds the compressed illustration so the customer view still works from one HTML file. The workspace copy is `assets/product-iphone-14.jpg`. It was generated with the built-in ImageGen tool.

Prompt: Use case: product-mockup. Asset type: small product photo in a mobile marketplace return details screen. Photorealistic square catalog photograph of an illustrative iPhone 14 in midnight blue, rear three-quarter view with two diagonal camera lenses, centered and fully visible, on a very pale lavender-white studio background. Soft neutral studio light, subtle contact shadow, clean glass and aluminium finish, generous padding, legible at thumbnail size. One phone only, no logo, text, packaging, people, or watermark.
