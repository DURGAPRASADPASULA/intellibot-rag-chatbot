"""Generates 5 realistic sample company knowledge base PDFs using PyMuPDF (fitz)."""

from __future__ import annotations

from pathlib import Path

import pymupdf as fitz  # PyMuPDF

OUT_DIR = Path(__file__).resolve().parent.parent / "sample_docs"

SAMPLE_DOCS = [
    (
        "01_company_handbook_hr.pdf",
        "NovaTech Systems — Employee HR Handbook (2026)",
        [
            (
                "1. Working Hours & Hybrid Policy",
                "Standard core collaboration hours are 10:00 AM to 4:00 PM local time, Monday through Friday. "
                "NovaTech operates a flexible hybrid model requiring two in-office days per week (Tuesday and Thursday) "
                "for employees living within 35 km of an office hub. Fully remote roles require quarterly team offsites.",
            ),
            (
                "2. Paid Annual Leave & Public Holidays",
                "Full-time employees receive 24 days of paid annual leave per calendar year, accrued at 2 days per month. "
                "Employees also receive 12 paid public holidays and up to 5 unused annual leave days may carry over into "
                "the following year. Sick leave provides 10 paid days annually without requiring a medical certificate for "
                "absences of 2 consecutive days or fewer.",
            ),
            (
                "3. Business Travel & Expense Reimbursements",
                "Domestic business travel meal reimbursement is capped at $65 per day with itemized receipts submitted "
                "within 14 days of trip completion. International travel meals are capped at $110 per day. Economy airfare "
                "must be booked at least 14 days in advance using the corporate travel portal. Home-office ergonomic "
                "stipends provide up to $600 once every 24 months for full-time staff.",
            ),
            (
                "4. Parental Leave & Wellness",
                "Primary caregivers receive 16 weeks of fully paid parental leave, and secondary caregivers receive 6 weeks "
                "paid leave. Every employee is eligible for a $50 monthly wellness allowance covering gym memberships, "
                "mental health apps, or fitness classes.",
            ),
        ],
    ),
    (
        "02_engineering_standards.pdf",
        "NovaTech Systems — Engineering Standards & Release Guide",
        [
            (
                "1. Source Control & Pull Request Rules",
                "All production changes must land through feature branches and GitHub Pull Requests against main. "
                "Pull requests require at least 80 percent automated unit test coverage and two peer approvals from "
                "code owners before merging. Force pushes to protected branches are strictly disabled.",
            ),
            (
                "2. API Design & Observability",
                "REST APIs must follow semantic versioning under /v1/ and /v2/ prefixes, return structured JSON error "
                "envelopes with trace IDs, and enforce rate limiting at the API gateway. Every production microservice "
                "must expose /healthz and /metrics endpoints and emit structured JSON logs with request latency.",
            ),
            (
                "3. CI/CD Deployment Windows",
                "Automated staging deployments execute on every merge to main. Production releases run Monday through "
                "Thursday between 9:00 AM and 3:00 PM UTC using blue-green canary rollouts (10% traffic for 15 minutes). "
                "Friday deployments are frozen except for P0 hotfixes approved by the VP of Engineering.",
            ),
            (
                "4. Code Quality & Dependency Audits",
                "Python services target Python 3.11+ with strict type annotations checked via mypy and formatting via "
                "ruff. Automated security scans run nightly and any critical CVE must be patched within 48 hours.",
            ),
        ],
    ),
    (
        "03_product_faq_guide.pdf",
        "NovaTech Cloud — Product FAQ & Pricing Guide",
        [
            (
                "1. Subscription Plans & Free Trial",
                "NovaTech Cloud offers three tiers: Starter ($0/month up to 3 seats and 500 documents), Team "
                "($29/seat/month up to 10,000 documents with SSO), and Enterprise (custom annual pricing with unlimited "
                "workspaces and dedicated VPC hosting). New workspace teams receive a 14-day free trial with no credit "
                "card required.",
            ),
            (
                "2. Uptime SLA & Support Response Times",
                "Enterprise plans include a 99.95% monthly uptime SLA with 24/7 priority incident response within 15 minutes "
                "for P1 outages. Team plans receive email and chat support within 4 business hours, Monday to Friday. "
                "Starter plans are supported via community documentation and forums.",
            ),
            (
                "3. Supported Document Formats & Limits",
                "The document engine supports PDF, TXT, Markdown, and CSV uploads up to 50 MB per file. Scanned PDFs "
                "without embedded text layers require optical character recognition (OCR) preprocessing before indexing. "
                "Vector search latency is guaranteed below 2 seconds at the 95th percentile.",
            ),
            (
                "4. Billing & Data Export",
                "Annual subscriptions receive a 20 percent discount compared to monthly billing. Customers may export "
                "all workspace documents, chat transcripts, and audit logs in JSON or Markdown format at any time.",
            ),
        ],
    ),
    (
        "04_security_nda_policy.pdf",
        "NovaTech Systems — Information Security & NDA Policy",
        [
            (
                "1. Encryption & Key Management",
                "All customer data and uploaded documents are encrypted with AES-256 at rest and TLS 1.3 in transit. "
                "Encryption keys rotate automatically every 90 days via hardware security modules (HSM). Hardcoding "
                "API keys, passwords, or access tokens in source code is strictly prohibited; secrets must live in "
                "environment variables or an approved secrets vault.",
            ),
            (
                "2. Incident Reporting Protocol",
                "Employees and contractors must report any suspected security incidents, leaked credentials, or "
                "unauthorized data access to the Security Response Team within 1 hour of discovery via the internal "
                "incident hotline or security portal. All P0 breaches trigger executive notification within 2 hours.",
            ),
            (
                "3. Confidentiality & Mutual NDA",
                "Confidential client data may only be accessed by authorized personnel on a least-privilege basis. "
                "Mutual Non-Disclosure Agreements (NDAs) remain valid for 3 years after contract termination unless "
                "superseded by stricter regulatory mandates such as GDPR or HIPAA.",
            ),
            (
                "4. Access Control & MFA",
                "Multi-factor authentication (MFA) using hardware security keys or TOTP apps is mandatory for all "
                "corporate accounts, cloud consoles, and source repositories. Inactive guest accounts are automatically "
                "deprovisioned after 30 days.",
            ),
        ],
    ),
    (
        "05_onboarding_roadmap.pdf",
        "NovaTech Systems — 30-Day New Hire Onboarding Roadmap",
        [
            (
                "1. Week 1 — Environment & Orientation",
                "Complete IT laptop provisioning, MFA setup, and security awareness training within the first 3 business "
                "days. Meet your assigned onboarding buddy, review the Engineering Standards handbook, and run the local "
                "development stack end-to-end by Day 5.",
            ),
            (
                "2. Week 2 — First Contribution",
                "Shadow two code reviews and pair-program with a senior engineer on an active sprint ticket. "
                "New hires complete their first production bug-fix pull request by the end of Week 2, verified with "
                "at least 80 percent test coverage and peer approvals.",
            ),
            (
                "3. Week 3 & Week 4 — Feature Ownership",
                "During Week 3, own a scoped starter feature from technical design note to staging verification. "
                "In Week 4, deploy the feature through the canary rollout pipeline, present a 10-minute demo during "
                "team show-and-tell, and attend your 30-day feedback check-in with your manager.",
            ),
            (
                "4. Learning Budget",
                "Every new hire receives an annual $1,200 professional learning budget available immediately after Day 30 "
                "for certifications, technical books, or conference registrations approved by their manager.",
            ),
        ],
    ),
]


def create_pdf(filename: str, title: str, sections: list[tuple[str, str]]) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / filename
    doc = fitz.open()
    page = doc.new_page(width=595, height=842)  # A4

    y = 54
    page.draw_rect(fitz.Rect(36, 36, 559, 98), color=None, fill=(0.06, 0.11, 0.22))
    page.insert_text((50, 74), title, fontsize=14, fontname="helv", color=(1, 1, 1))
    y = 122

    for heading, body in sections:
        page.insert_text((44, y), heading, fontsize=12, fontname="hebo", color=(0.08, 0.15, 0.32))
        y += 12
        rect = fitz.Rect(44, y, 551, y + 125)
        rc = page.insert_textbox(rect, body, fontsize=10.5, fontname="helv", color=(0.15, 0.18, 0.22), lineheight=1.45)
        used = max(65, 125 - max(0, rc))
        y += used + 18

    page.insert_text(
        (44, 808),
        f"Sample Knowledge Base Document • {filename} • For IntelliBot RAG Demo",
        fontsize=8.5,
        fontname="helv",
        color=(0.45, 0.48, 0.54),
    )

    doc.save(str(path))
    doc.close()
    return path


def main() -> None:
    for fname, title, sections in SAMPLE_DOCS:
        out = create_pdf(fname, title, sections)
        print(f"Created {out}")


if __name__ == "__main__":
    main()
