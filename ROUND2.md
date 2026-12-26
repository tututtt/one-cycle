# Decision support and second run

The first test exposed too many ambiguous single-letter replies. The 72 examples became a development set when we inspected the mistakes. Keep the original three-call records in pilot/ and compare them with five fresh calls. For clarity, the first run used a 4-token cap, current runs allow 24 for actions. The short baseline grammar can only emit a single letter in either run.

The current policy uses one seven-way direct answer as a check plus four event-specific readings (yes/no/unspecified, verb, timing and English paraphrase). Require three of four for a proposed check. Veto a conflicting literal pin or a concrete dissent from the direct answer unless all four focused answers agree. Scope and conflict heuristics are code in route.mjs. These regexes can miss phrasings and can over-hold. The yes/no answers and word selections share a model. They are correlated, not independent estimates of probability.

The next 48 notes form an additional constructed set, not a third-party blind benchmark. The examples and ambiguity conventions were written by the same AI assistant as the prompts. Freeze the final prompts, policy and both keys together before the first inference on those notes. Report this cohort separately. The scorer can reveal mistakes after handoff. In real use, confirm the proposed pin behavior against the design requirement before changing anything. No tool edits the DUT.

