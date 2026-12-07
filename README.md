# Return Resolution Assistant

A refurbed case-study prototype designed to reduce avoidable Customer Service contacts about returns and refunds. It helps customers see what has happened, what to expect next, and when they need help.

## Try the prototype

Open `return-resolution-assistant.html` in a browser. **Customer View** loads a synthetic return immediately. Use the presentation controls to switch scenarios. Routine cases explain the status and next milestone. Other cases guide customers to the seller, an existing conversation, or refurbed Customer Service as appropriate.

Customers can review and confirm a draft message. Seller messages and support submissions are simulated. The return records and operating rules were created for this case study.

## Evaluate the agent

In a local copy, open **Settings** to save your own Anthropic API key in the browser and check the connection. In **Agent Studio → Test Cases**, run one case or the full suite. **Evaluation Results** shows the expected and actual outcome, the automated checks, and **Pass** and **Fail** review controls.

Run the local checks from the repository folder:

```sh
node --test evals/run-checks.cjs
```

The local suite includes 14 synthetic scenarios. Those scenarios test the agent’s decisions. Measuring the effect on Customer Service contacts requires real customer usage.
