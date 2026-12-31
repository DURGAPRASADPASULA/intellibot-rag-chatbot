# IntelliBot — RAGAS Evaluation Report

> **Framework:** RAGAS-compatible offline evaluation (use ragas.evaluate() when OPENAI_API_KEY is configured)
> **Documents Indexed:** `5` · **Total Chunks:** `15`

## Summary Metrics

| Metric | Score / Value | Target | Status |
| :--- | :--- | :--- | :--- |
| **Faithfulness** | `0.981` | >= 0.80 | PASS |
| **Answer Relevancy** | `0.994` | >= 0.70 | PASS |
| **Context Precision** | `0.983` | >= 0.75 | PASS |
| **Avg Retrieval Latency** | `1.11 ms` | < 2000 ms | PASS |
| **Hallucination Abstention** | `2/2` | 100% | PASS |

## Case-by-Case Breakdown

| # | Question | Expected Source | Abstained | Faithfulness | Relevancy | Precision | Retrieval (ms) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | How many days of paid annual leave do full-time employees receive? | `01_company_handbook_hr.pdf` | `False` | `0.979` | `0.938` | `1.000` | `1.23` |
| 2 | What is the maximum meal reimbursement per day during domestic business travel? | `01_company_handbook_hr.pdf` | `False` | `0.958` | `1.000` | `1.000` | `1.21` |
| 3 | What test coverage percentage is required before merging pull requests? | `02_engineering_standards.pdf` | `False` | `0.974` | `1.000` | `1.000` | `1.09` |
| 4 | What is the uptime SLA guarantee for Enterprise plan customers? | `03_product_faq_guide.pdf` | `False` | `0.983` | `1.000` | `1.000` | `1.07` |
| 5 | How long is the free trial period for new workspace teams? | `03_product_faq_guide.pdf` | `False` | `0.983` | `1.000` | `1.000` | `1.14` |
| 6 | How are customer documents encrypted at rest and in transit? | `04_security_nda_policy.pdf` | `False` | `0.976` | `1.000` | `1.000` | `1.05` |
| 7 | Within how many hours must suspected security incidents be reported? | `04_security_nda_policy.pdf` | `False` | `0.974` | `1.000` | `0.833` | `1.11` |
| 8 | When do new hires complete their first production bug-fix PR during onboarding? | `05_onboarding_roadmap.pdf` | `False` | `0.980` | `1.000` | `1.000` | `1.13` |
| 9 | Who won the 1998 FIFA World Cup final and what was the score? | `ABSTAIN` | `True` | `1.000` | `1.000` | `1.000` | `1.04` |
| 10 | Give me a recipe for spicy sourdough garlic bread. | `ABSTAIN` | `True` | `1.000` | `1.000` | `1.000` | `1.03` |
