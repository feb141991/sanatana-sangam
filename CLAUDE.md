## Shoonaya workflow

Before making changes in this repository, read `.claude/WORKFLOW.md` and follow its agent routing, scope lock, regression guardrails, and verification requirements.

## Brand voice

Before writing any public text, read `docs/marketing/BRAND_MESSAGING.md`. It is the only source for Shoonaya's lines and the name.

## graphify

This project has a graphify knowledge graph at graphify-out/.

Rules:
- Before answering architecture or codebase questions, read graphify-out/GRAPH_REPORT.md for god nodes and community structure
- If graphify-out/wiki/index.md exists, navigate it instead of reading raw files
- After modifying code files in this session, run `graphify update .` to keep the graph current (AST-only, no API cost)
