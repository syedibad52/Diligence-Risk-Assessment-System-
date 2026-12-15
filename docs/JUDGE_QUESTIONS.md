# Clarifying Questions for the Panel

Ask the "Must ask" questions first. Write the answers down and adjust the plan using the "If they say…" notes.

## Must ask (these change what we build)
1. **Field agent's scope.** Does the field agent only enter data, or should they also see the risk score? Can a manager edit the assessment, or only the agent?
   - Answer:
   - If they say managers can edit: allow MANAGER on the assessment edit action.
2. **New vs existing suppliers.** Is this only for onboarding new suppliers, or also for re-assessing current ones? A new supplier has no delivery or complaint history with us. Should the agent enter what the supplier declares, their record with other customers, or both?
   - Answer:
   - If they say declared/history: change the labels only (e.g. "Declared OTD %"). The engine stays the same.
3. **Mandatory certifications.** Which certifications are mandatory? (ISO 9001 for everyone? IATF 16949 for production parts?) Is a missing mandatory cert always High risk, or can it be a conditional approval with a deadline?
   - Answer:
   - Update the knock-outs and `mandatoryDocsByCategory` in the `RiskConfig` seed.
4. **Request documents.** When a manager requests more documents, does it go back to the field agent, or should the supplier get a notification or portal?
   - Answer:
   - If they say supplier portal: out of scope. Present it as "the field agent relays it" and mention a portal as future work.
5. **Override.** Can a manager approve a High-risk supplier, or reject a Low-risk one, with a written justification? Or does the risk level block the decision?
   - Answer:
   - If overrides are allowed: add a "justification required" field when the decision goes against the risk level (~10 min).
6. **AI use.** Can we call an external AI API like Gemini, or are there data-privacy limits? Should the AI only explain the score, or also take part in deciding it?
   - Answer:
   - If external AI isn't allowed: use the templated fallback summary only.

## Should ask (evaluation and logistics)
7. How will you evaluate? What's the weighting between functionality, AI, UI and presentation? Will you log in and test it yourselves on a hosted URL?
   - Answer:
8. What are the final deliverables: GitHub repo, README, slides, demo video? How long is the demo slot?
   - Answer:
9. Are AI coding tools, UI component libraries and boilerplate templates allowed?
   - Answer:

## Nice to ask (shows real-world thinking)
10. Should the system track certificate expiry and schedule periodic re-assessment, for example every 6 months for medium-risk suppliers?
    - Answer:
11. Do high-value or single-source suppliers need a second-level approval?
    - Answer:
12. Is the scope India-only (GST/PAN/CIN validation), or multi-country?
    - Answer:
13. Do you need an audit trail of who changed what and who approved what?
    - Answer:
