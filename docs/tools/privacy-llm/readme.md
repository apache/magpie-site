# `tools/privacy-llm/`

Rendered page: https://magpie-v0-9-test.staged.apache.org/docs/tools/privacy-llm/readme/

Source: https://github.com/apache/magpie/blob/v0-9-test/docs/tools/privacy-llm/readme.md

<!-- SPDX-License-Identifier: Apache-2.0
     https://www.apache.org/licenses/LICENSE-2.0 -->

**Capability:** substrate:privacy

**Harness:** agnostic

Privacy-LLM PII-scrubbing gate. Standalone redactor / checker pair that screens content for PII before it reaches an external LLM. See [`tool.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/privacy-llm/tool.md) and [`wiring.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/privacy-llm/wiring.md) for integration details, [`models.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/privacy-llm/models.md) for the model catalogue, and [`pii.md`](https://github.com/apache/magpie/blob/v0-9-test/tools/privacy-llm/pii.md) for the PII taxonomy.

## Prerequisites

- **Runtime:** Python 3.14 run via `uv` (stdlib only) — the `redactor/` and `checker/` sub-tools.
- **CLIs:** None beyond the runtime.
- **Credentials / auth:** None.
- **Network:** Runs fully offline/local; the LLM endpoints it gates (Claude Code, `*.apache.org`, local Ollama / vLLM, opt-in third-party) are configured, not prerequisites of the tool itself.
