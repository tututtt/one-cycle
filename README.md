# One Cycle · 一拍之差

**Can B enter as A leaves?** The trace at 65 ns is identical. One engineer wants a same-edge replacement. Another wants the writer to wait. A low `in_ready` is a failure under the first contract and a match under the second.

[Open the live viewer](https://tututtt.github.io/one-cycle/) · [Offline HTML](https://github.com/tututtt/one-cycle/raw/refs/heads/main/index.html) · [Captioned walkthrough, 2 min 13 s](https://tututtt.github.io/one-cycle/guide/walkthrough.mp4) · [中文说明](README.zh.md) · [Run instructions](RUN.md)

**[Try the order test](https://tututtt.github.io/one-cycle/#order).** What happens if an option moves from A to B? On 60 new notes, the original reader matched 34 references and the optional calibrated reader matched 45. Both made four concrete mistakes. Open *Regressions* to see what got worse.

![A stored word exits while the replacement waits.](guide/01-edge.png)

## Review one requirement

1. Open **index.html** locally in a modern browser. Switch between N45 and N55 without moving the cursor. The measured trace stays fixed. The expected level changes.
2. Select **N45 → Try M2**. The original M0 and alternate M2 are separate Icarus captures. In M2, B2 enters at 65 ns and leaves at 75 ns. In M0, B2 waits and leaves at 85 ns. Nothing was lost.
3. **Save testbench** exports a self-contained SystemVerilog file with the chosen parameters. Run `iverilog -g2012 -s witness -o check.vvp onecycle.sv`, then `vvp check.vvp`. The short test removes the earlier scenarios. Its reset, fill and probe edges land at 5, 15 and 25 ns.
4. Under **Spark readings**, open H18. The word 拒绝 means *refuse*. Spark suggests the opposite. Switch to WAIT and save the corrected test. Scores always retain the original error.
5. **Verification → Check another capture** reads a local file from the supplied probe. Try **Inject X**, then **M2**. The importer checks the stimulus and one selected pin. It accepts the flat 1 ps VCD format this project generates. It is deliberately narrow.

The viewer is self-contained. It replays measurements, shows pre-edge values and generates a compact test from fixed HDL. The model and hardware tools run separately on the local machine. To review a new requirement see [own.py](own.py) and [RUN.md](RUN.md).

## What ran locally

![N45 from source text through the local model, structured executor and test.](guide/02-run.png)

- [SparkACEHarness](https://github.com/XHToken/spark-ace-harness/tree/241b2d51e9c5c8c6a12287e90ab6e1eddf0f18a6) launches its pinned llama.cpp server through `LlamaRuntime`. [reader.mjs](reader.mjs) sends controlled text prompts to loopback. Spark-X2.6-1.7B Q4_K_M interprets the required action. No answer key, pin trace or RTL parameters enter the prompts.
- The [router](route.mjs) identifies an event family from words. One direct classification checks four focused readings. Three must agree. Conflict checks can defer the result. The constrained strings select an allowlisted probe. All suggestions need review.
- [handoff.mjs](handoff.mjs) verifies request digests, decodes the raw replies and binds them to measured pins. The Harness [structured skill](skill/review.py) validates the mode matrix and proof controls, checks authorized input and output paths via the host, and produces a CSV and JSON under a write receipt. The normal Harness delivery check also reads the CSV. The scoring key stays out of this operation.
- A second run changes a **copy** of one sampled bit to X. The skill rejects it before writing. Replaying the original packet yields the same CSV bytes. [Receipt](fresh/receipt.json) · [All replies](fresh/trace.json) · [Checks](fresh/checks.csv).
- Icarus runs six probes per mode. The VCD parser separately reads pre-edge values and compares them with simulation prints. [Yosys](rtl/proof.v) checks the pins and one transition from arbitrary two-state occupancy, stored byte and input pins. The model treats an empty register's payload as irrelevant. Eight passing designs and three intentionally failing controls are in [hardware.json](evidence/hardware.json).

## What the measurements say

| Notes | Run | Exact, including correct holds | Proposed tests | Wrong proposals | Both sides right | Median / p95 per note |
|---|---|---:|---:|---:|---:|---:|
| Original 72 | Direct | 16 | 14 | 7 | 1/30 | 155 / 172 ms |
| Original 72 | Pilot | 36 | 30 | 6 | 6/30 | 591.5 / 1,375 ms |
| Original 72 | Checked | 43 | 38 | 7 | 7/30 | 1,236.5 / 1,666 ms |
| Additional 48 | Direct | 18 | 17 | 8 | 2/18 | 149.5 / 170 ms |
| Additional 48 | Checked | 30 | 21 | 3 | 4/18 | 1,198.5 / 1,600 ms |

On the additional set, the checked approach made **18 correct proposals, 3 wrong proposals and 27 deferrals**. Of the deferrals, 12 were appropriate and 15 missed a decidable requirement. Getting both sides of a wording change right remains difficult. A waveform can verify what the circuit did. It cannot decide what the author meant.

These are synthetic, author-labeled English and Chinese examples. The original 72 informed revisions. The additional 48 share the same domain and were frozen with the revised policy before their scored run. No independent human validation or field accuracy is claimed. The same 1.7B model supplies all readings. Latencies sum per-request wall times on CPU, excluding model loading, simulation and delivery. [Original scores](evidence/metrics.json) · [Additional scores](fresh/metrics.json) · [Protocol](ROUND2.md)

## Does the position of the answer matter?

![Changing the order of A and B keeps the wording fixed](guide/09-order.png)

The unmodified model changed its semantic answer in **26 of 112** English or Chinese order swaps. In the viewer, selecting A twice corresponds to picking opposite actions. A robust reader would switch letters and keep the action.

The optional `--check-order` mode reverses the choices, aligns the two log-probability gaps by meaning and combines them with the first five readings. Three small ridge fits use only the 60 single-rule examples from the original 72. The 48 additional examples informed feature selection. They are development data for this experiment. On these, H18 changes to WAIT, H26 to DRAIN and H27 to ASK. All original errors remain in the record.

The [policy and coefficients](https://github.com/tututtt/one-cycle/tree/b2c84ee68db62ad7b4f3219d36a1baba3ed49de0/order) were fixed before authoring [60 new notes](data/revision.json). The score cutoff and weights stayed fixed. Both workflows saw identical notes and initial replies. Counts include appropriate deferrals.

| New 60 | Exact | Proposals | Wrong proposals | Correct holds / all holds | Both sides of pair correct | Median requests per note |
|---|---:|---:|---:|---:|---:|---:|
| Original five prompts | 34 | 27 | 4 | 11/33 | 4/24 | 1,346 ms |
| With order check | 45 | 39 | 4 | 10/21 | 13/24 | 2,438.5 ms |

Fifteen decisions improved and four regressed. The new reader made two polarity errors (R02, R29) and guessed on two unresolved cases (R31, R48). Never accept a test for an unresolved design choice without asking the designer. The option check adds up to four local inference calls. It cannot replace review. [Paired outputs](order/test/views.json) · [Measurements](order/report.json) · [Reproduction](RUN.md#repeat-the-order-test)

## External hardware check

![Measured transfers in an unmodified open-source AXI Stream register.](guide/03-traffic.png)

[Alex Forencich’s axis_register.v](https://github.com/alexforencich/verilog-axis/blob/b9e0af36341a81ae80d6a8467b029d79c69b71cb/rtl/axis_register.v) is included byte-for-byte with its MIT notice. Three settings × every 8-bit readiness mask gave 768 runs. Each sent A1 through A8, then checked the output sequence, final marker, stalled data stability and absence of extra output. Readiness stays high after clock eight. With a continuously ready sink, bypass, simple register and skid buffer took **8, 16 and 9 clocks** after initial reset and warm-up. The modes have different storage and timing tradeoffs. This separate integration experiment neither asserts a defect upstream nor treats the skid buffer as a one-slot implementation.

## Scope and attribution

Individual entrant [tututtt](https://github.com/tututtt) ([Ugywngl on Hugging Face](https://huggingface.co/Ugywngl)) set the competition goal, requested a high-quality entry, and authorized local execution and publication for the [Spark × SparkACEHarness local challenge](https://github.com/XHToken/spark-ace-harness/issues/7). OpenAI Codex designed and implemented the workflow, authored the synthetic notes, labels and new RTL, executed the tests and prepared the bilingual walkthrough. No independent human labeling or re-test is claimed. No private design, credentials, client files or model weights are in the submission. The external component retains its original license. Third-party software is obtained separately and follows its own licensing terms.
