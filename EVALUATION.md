# One Cycle • evaluation protocol

## Before the scored run
Development uses the 14 examples under test/, including the two warm-up notes. A direct seven-class instruction is the baseline. The alternative asks a concrete pin question twice with bilingual examples. The event router uses nouns, never a simulation result. Hold ambiguous scope, competing concrete choices, invalid replies or fewer than two agreeing concrete readings. One direct and two focused calls share the model, sampling settings and hardware. The additional calls cost time.

## Test set
The frozen 72 author-written synthetic notes in data/notes.json include 30 minimal pairs (10 per event) plus 12 questions, omissions, contradictions or mixed requirements. Half are in Chinese. data/key.json is for grading only. This is an in-project engineering diagnostic. The labels are authored with the examples, not a hidden or independently reviewed test. No scored answer is passed to the runner. Count an ASK on a decidable note as a miss for strict accuracy. A pair succeeds only when both readings are right. Report all release errors, coverage, correct holds and median and p95 latency. A candidate is a proposed test, never an approved change.

## Hardware expectations
Single byte, single slot, synchronous clear. Check all eight combinations of three choices. For each choice, the opposite pin on the same prefix must flip the outcome. Require all 48 probe outcomes to match the mode matrix, and all captured pins to agree with an independent VCD read. Verify a two-state transition relation using arbitrary control pins, byte and starting slot for each configuration. Require counterexamples on three faulty designs. A pin match does not prove the complete implementation. An independently verified RTL implementation does not validate a language interpretation.

## Safety of delivery
Stop on missing, stale or tampered evidence. Re-run the generated minimal check on the failing mode, then on the mode differing in just one bit. Do not fabricate an output for undecided cases. No model string is evaluated as a command or inserted in HDL.

