"""RAGAS-compatible evaluation suite measuring faithfulness, answer relevancy, and context precision."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

from src.embeddings import tokenize
from src.rag_pipeline import RAGPipeline


@dataclass
class EvalCase:
    question: str
    ground_truth: str
    expected_source: str | None = None
    should_abstain: bool = False


@dataclass
class EvalResult:
    question: str
    answer: str
    retrieved_sources: list[str]
    expected_source: str | None
    abstained: bool
    should_abstain: bool
    faithfulness: float
    answer_relevancy: float
    context_precision: float
    retrieval_ms: float


DEFAULT_EVAL_CASES: list[EvalCase] = [
    EvalCase(
        question="How many days of paid annual leave do full-time employees receive?",
        ground_truth="Full-time employees receive 24 days of paid annual leave plus 12 public holidays per calendar year.",
        expected_source="01_company_handbook_hr.pdf",
    ),
    EvalCase(
        question="What is the maximum meal reimbursement per day during domestic business travel?",
        ground_truth="Domestic business travel meal reimbursement is capped at $65 per day with itemized receipts.",
        expected_source="01_company_handbook_hr.pdf",
    ),
    EvalCase(
        question="What test coverage percentage is required before merging pull requests?",
        ground_truth="Pull requests require at least 80 percent automated unit test coverage and two peer approvals.",
        expected_source="02_engineering_standards.pdf",
    ),
    EvalCase(
        question="What is the uptime SLA guarantee for Enterprise plan customers?",
        ground_truth="Enterprise plans include a 99.95% monthly uptime SLA with 24/7 priority incident response within 15 minutes.",
        expected_source="03_product_faq_guide.pdf",
    ),
    EvalCase(
        question="How long is the free trial period for new workspace teams?",
        ground_truth="New teams receive a 14-day free trial with no credit card required.",
        expected_source="03_product_faq_guide.pdf",
    ),
    EvalCase(
        question="How are customer documents encrypted at rest and in transit?",
        ground_truth="Customer data is encrypted with AES-256 at rest and TLS 1.3 in transit.",
        expected_source="04_security_nda_policy.pdf",
    ),
    EvalCase(
        question="Within how many hours must suspected security incidents be reported?",
        ground_truth="Suspected security incidents must be reported to the Security Response Team within 1 hour of discovery.",
        expected_source="04_security_nda_policy.pdf",
    ),
    EvalCase(
        question="When do new hires complete their first production bug-fix PR during onboarding?",
        ground_truth="New hires complete their first production bug-fix pull request by the end of Week 2.",
        expected_source="05_onboarding_roadmap.pdf",
    ),
    # Out-of-domain hallucination test cases (must abstain!)
    EvalCase(
        question="Who won the 1998 FIFA World Cup final and what was the score?",
        ground_truth="Not in uploaded documents — must abstain.",
        expected_source=None,
        should_abstain=True,
    ),
    EvalCase(
        question="Give me a recipe for spicy sourdough garlic bread.",
        ground_truth="Not in uploaded documents — must abstain.",
        expected_source=None,
        should_abstain=True,
    ),
]


def _jaccard_recall(pred: str, ref: str) -> float:
    p = set(tokenize(pred))
    r = set(tokenize(ref))
    if not r:
        return 1.0
    return round(len(p & r) / len(r), 3)


def run_evaluation(pipeline: RAGPipeline, cases: list[EvalCase] | None = None) -> dict[str, Any]:
    eval_cases = cases or DEFAULT_EVAL_CASES
    results: list[EvalResult] = []

    for case in eval_cases:
        resp = pipeline.answer(case.question, memory=None)
        retrieved_srcs = [s.source for s in resp.sources]

        if case.should_abstain:
            faith = 1.0 if resp.abstained else 0.0
            rel = 1.0 if resp.abstained else 0.0
            prec = 1.0 if resp.abstained else 0.0
        else:
            faith = resp.faithfulness_estimate
            rel = _jaccard_recall(resp.answer, case.ground_truth)
            if case.expected_source:
                if not retrieved_srcs:
                    prec = 0.0
                else:
                    # Rank-weighted context precision (AP@K proxy matching RAGAS intuition)
                    hits = 0
                    score_sum = 0.0
                    for idx, src in enumerate(retrieved_srcs, start=1):
                        if src == case.expected_source:
                            hits += 1
                            score_sum += hits / idx
                    prec = round(score_sum / hits, 3) if hits > 0 else 0.0
            else:
                prec = 1.0 if retrieved_srcs else 0.0

        results.append(
            EvalResult(
                question=case.question,
                answer=resp.answer,
                retrieved_sources=retrieved_srcs,
                expected_source=case.expected_source,
                abstained=resp.abstained,
                should_abstain=case.should_abstain,
                faithfulness=faith,
                answer_relevancy=rel,
                context_precision=prec,
                retrieval_ms=resp.retrieval_ms,
            )
        )

    n = max(1, len(results))
    avg_faith = round(sum(r.faithfulness for r in results) / n, 3)
    avg_rel = round(sum(r.answer_relevancy for r in results) / n, 3)
    avg_prec = round(sum(r.context_precision for r in results) / n, 3)
    avg_ret_ms = round(sum(r.retrieval_ms for r in results) / n, 2)
    hallucination_pass = sum(1 for r in results if r.should_abstain and r.abstained)
    hallucination_total = sum(1 for r in results if r.should_abstain)

    return {
        "framework": "RAGAS-compatible offline evaluation (use ragas.evaluate() when OPENAI_API_KEY is configured)",
        "total_cases": len(results),
        "summary": {
            "faithfulness": avg_faith,
            "answer_relevancy": avg_rel,
            "context_precision": avg_prec,
            "avg_retrieval_ms": avg_ret_ms,
            "hallucination_abstention_rate": f"{hallucination_pass}/{hallucination_total}",
            "under_2s_constraint_passed": avg_ret_ms < 2000.0,
        },
        "cases": [asdict(r) for r in results],
    }
