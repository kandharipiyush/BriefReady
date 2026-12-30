"""Seeds the prebuilt Demo Account and Hackathon Demo Project."""

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import (
    ActivityLog,
    AmbiguityFlag,
    ClarificationQuestion,
    ContradictionFlag,
    Project,
    ProjectBrief,
    ProjectVersion,
    Requirement,
    ScopeChange,
    User,
)
from app.security import hash_password
from app.services.brief_engine import generate_brief_payload
from app.services.evidence_engine import verify_evidence
from app.services.readiness_engine import calculate_readiness

settings = get_settings()

DEMO_ECOMMERCE_REQUEST = (
    "Build a modern e-commerce website for my clothing brand. "
    "Customers should be able to browse products, add items to cart, and pay online. "
    "I also want an admin panel to manage products and orders. "
    "Make it easy to use and launch as soon as possible."
)


def seed_demo_data(db: Session) -> User:
    user = db.query(User).filter(User.email == settings.DEMO_USER_EMAIL).first()
    if not user:
        user = User(
            email=settings.DEMO_USER_EMAIL,
            full_name="Piyush Kandhari",
            role="Product Lead • Demo Workspace",
            company="The Fantastic Four Studio",
            password_hash=hash_password(settings.DEMO_USER_PASSWORD),
            is_demo=True,
            ai_consent_default=True,
            retain_raw_requests=True,
        )
        db.add(user)
        db.flush()

    existing_demo = (
        db.query(Project)
        .filter(Project.owner_id == user.id, Project.is_demo == True)
        .first()
    )
    if existing_demo:
        return user

    # Primary Hackathon Demo Project: Modern E-Commerce Website for a Clothing Brand
    project = Project(
        owner_id=user.id,
        title="Modern E-Commerce Website for a Clothing Brand",
        client_name="Aarav Mehta • Vela Apparel",
        project_type="E-Commerce Web Application",
        original_request=DEMO_ECOMMERCE_REQUEST,
        source_channel="WhatsApp Message",
        summary=(
            "DEMO PROJECT — The client requests an online clothing storefront with product browsing, "
            "cart, online payment, and an admin panel. 7 core capabilities are confirmed from source wording, "
            "while 5 items remain unclear and 7 critical decisions (payment gateway, shipping, inventory, "
            "variants, refund policy, acceptance criteria, deployment) are missing."
        ),
        objective="Launch a customer-facing online clothing store with online payments and staff product/order management.",
        target_users=["Clothing brand customers (mobile & desktop shoppers)", "Store owner / admin staff"],
        business_goals=[
            "Enable direct-to-consumer online apparel sales",
            "Give staff a self-service admin panel for products and orders",
        ],
        deliverables_overview=[
            "Responsive e-commerce storefront",
            "Product catalog & browsing pages",
            "Shopping cart & online checkout flow",
            "Online payment integration (provider TBC)",
            "Admin panel for product & order management",
        ],
        constraints=["Launch target described only as 'as soon as possible' (date TBC)", "Budget not specified"],
        exclusions=[
            "Native iOS / Android apps not requested — confirm exclusion.",
            "Multi-vendor marketplace not requested.",
        ],
        ai_provider_used="demo-seed (verified evidence)",
        ai_consent_given=True,
        is_demo=True,
        current_version=1,
    )
    db.add(project)
    db.flush()

    raw_reqs = [
        # CONFIRMED (7)
        ("REQ-001", "E-Commerce Website", "Public online store tailored for the client's clothing brand.", "Functional", "Critical", 3.0, "CONFIRMED", "explicit", False, False, "e-commerce website for my clothing brand", 0.96, "", [], [], "Low", ["Accessible on desktop and mobile browsers", "Brand identity displayed consistently"]),
        ("REQ-002", "Product Browsing", "Customers can browse clothing products in the catalog.", "Functional", "High", 2.5, "CONFIRMED", "explicit", False, False, "browse products", 0.95, "", ["Product variant rules"], [], "Low", ["Customers can view product listing and open individual detail views"]),
        ("REQ-003", "Shopping Cart Functionality", "Customers can add clothing items to a shopping cart.", "Functional", "High", 2.5, "CONFIRMED", "explicit", False, False, "add items to cart", 0.96, "", ["Inventory tracking rules"], [], "Low", ["Add, adjust quantity, and remove items from cart with live subtotal"]),
        ("REQ-004", "Online Payment", "Customers can pay online to complete orders.", "Payments & Checkout", "Critical", 3.0, "CONFIRMED", "explicit", False, False, "pay online", 0.94, "", ["Payment provider selection", "Refund policy"], ["Checkout cannot be completed until a payment provider is selected."], "High", ["Successful payment creates a confirmed order record"]),
        ("REQ-005", "Admin Panel", "Protected administrative dashboard for internal store management.", "Admin & Roles", "High", 2.5, "CONFIRMED", "explicit", False, False, "admin panel", 0.95, "", ["Admin permissions definition"], [], "Low", ["Non-admin users cannot access administrative routes"]),
        ("REQ-006", "Product Management", "Admins can create, edit, and organize products inside the admin panel.", "Admin & Roles", "High", 2.0, "CONFIRMED", "explicit", False, False, "manage products", 0.94, "", ["Product variant management"], [], "Low", ["Admins can add, edit, publish, and archive products"]),
        ("REQ-007", "Order Management", "Admins can view and manage customer orders inside the admin panel.", "Admin & Roles", "High", 2.0, "CONFIRMED", "explicit", False, False, "orders", 0.92, "", ["Shipping provider", "Refund policy"], [], "Low", ["Admins can inspect order details and update fulfillment statuses"]),
        # UNCLEAR (5)
        ("REQ-008", "Meaning of 'Modern' Design", "Visual style is requested as 'modern' without brand colors, typography, or reference sites.", "Design & UX", "Medium", 1.5, "UNCLEAR", "inferred", False, False, "modern", 0.62, "Subjective aesthetic term — needs moodboard or 2–3 reference stores.", [], ["High rework risk during design review."], "Medium", []),
        ("REQ-009", "Ease of Use Targets", "Site must be 'easy to use' but lacks measurable UX or accessibility targets.", "Design & UX", "Medium", 1.5, "UNCLEAR", "inferred", False, False, "easy to use", 0.60, "No concrete usability benchmark (mobile-first, checkout steps, WCAG).", [], ["Subjective sign-off criteria."], "Low", []),
        ("REQ-010", "Expected Launch Window", "Client asks to launch 'as soon as possible' with no calendar deadline or milestone schedule.", "Timeline & Delivery", "Critical", 3.5, "UNCLEAR", "inferred", False, True, "launch as soon as possible", 0.55, "'ASAP' cannot be converted into sprints or reliable estimates without a target date.", [], ["Severe risk of misaligned delivery expectations."], "Critical", []),
        ("REQ-011", "Admin Permissions", "Single owner admin vs. multiple role-based staff accounts is unspecified.", "Admin & Roles", "Medium", 1.5, "UNCLEAR", "inferred", False, False, "admin panel to manage products and orders", 0.65, "Unclear who gets access and whether roles need restricted permissions.", [], ["Potential security gap or permission rework."], "Medium", []),
        ("REQ-012", "Checkout Expectations", "Guest checkout vs. mandatory customer accounts, promo codes, and tax display are undefined.", "Payments & Checkout", "High", 2.0, "UNCLEAR", "inferred", False, False, "add items to cart, and pay online", 0.64, "Checkout steps and account requirement are unstated.", [], ["Checkout flow changes after start cause rework."], "High", []),
        # MISSING (7)
        ("REQ-013", "Payment Provider", "No payment gateway (Razorpay, Stripe, PayPal), supported methods (UPI/cards/COD), or currency chosen.", "Integrations", "Critical", 4.0, "MISSING", "missing_gap", False, True, "", 0.85, "No gateway or currency specified in original request.", [], ["Blocks checkout integration, webhooks, and sandbox testing."], "Critical", []),
        ("REQ-014", "Shipping Provider", "Courier integration, flat vs. dynamic shipping rates, zones, and tracking notifications are missing.", "Integrations", "High", 2.5, "MISSING", "missing_gap", False, False, "", 0.82, "Delivery partner and rate model absent.", [], ["Checkout totals and fulfillment remain incomplete."], "High", []),
        ("REQ-015", "Inventory Tracking", "Rules for stock counts, low-stock alerts, reservations, and out-of-stock handling are missing.", "Business Logic", "High", 2.5, "MISSING", "missing_gap", False, False, "", 0.83, "No mention of stock tracking behavior.", [], ["Risk of overselling unavailable clothing sizes."], "High", []),
        ("REQ-016", "Refund & Return Policy", "Return window, size exchanges, order cancellations, and refund rules are not defined.", "Business Logic", "Medium", 2.0, "MISSING", "missing_gap", False, False, "", 0.80, "Critical for apparel e-commerce due to sizing returns.", [], ["Customer disputes and missing admin refund flows."], "Medium", []),
        ("REQ-017", "Product Variant Management", "Clothing requires size/color variants (S/M/L/XL × Color), SKUs, and size charts — none mentioned.", "Functional", "High", 2.5, "MISSING", "missing_gap", False, False, "", 0.86, "Flat products vs. variant matrix significantly changes DB schema.", [], ["Database rework if variants are introduced mid-build."], "High", []),
        ("REQ-018", "Acceptance Criteria", "No measurable Definition of Done exists to sign off on completed features.", "Governance", "High", 2.5, "MISSING", "missing_gap", False, True, "", 0.88, "Teams lack shared testing & launch sign-off checks.", [], ["Scope disputes during final delivery."], "High", []),
        ("REQ-019", "Deployment Requirements", "Hosting platform, domain, SSL, email sender, backups, and analytics needs are unspecified.", "Technical", "Medium", 1.5, "MISSING", "missing_gap", False, False, "", 0.78, "Operational launch dependencies omitted.", [], ["Launch delays awaiting DNS, hosting, or secrets."], "Medium", []),
        # AI SUGGESTIONS (2) — excluded from readiness score until approved
        ("REQ-020", "Size Guide & Fit Recommendations", "Adding an interactive size chart reduces return rates for online clothing brands.", "Design & UX", "Low", 1.0, "AI_SUGGESTION", "ai_suggestion", True, False, "", 0.75, "AI-suggested enhancement — NOT approved by client.", [], [], "Low", []),
        ("REQ-021", "Automated Order Confirmation Emails", "Send instant receipts and shipping status emails/WhatsApp updates to customers.", "Integrations", "Medium", 1.0, "AI_SUGGESTION", "ai_suggestion", True, False, "", 0.78, "AI-suggested enhancement — NOT approved by client.", [], [], "Low", []),
    ]

    req_objects = []
    req_by_code = {}
    for code, title, desc, cat, prio, wt, status, stype, is_ai, blocker, quote, conf, unc, deps, risks, rlevel, ac in raw_reqs:
        ev = verify_evidence(DEMO_ECOMMERCE_REQUEST, quote, status)
        req = Requirement(
            project_id=project.id,
            req_code=code,
            title=title,
            description=desc,
            category=cat,
            priority=prio,
            weight=wt,
            status=ev["status"],
            source_type=stype,
            is_ai_suggested=is_ai,
            is_critical_blocker=blocker,
            human_approved=False,
            evidence_quote=ev["evidence_quote"],
            evidence_verified=ev["evidence_verified"],
            evidence_start=ev["evidence_start"],
            evidence_end=ev["evidence_end"],
            evidence_note=ev["evidence_note"],
            confidence=conf,
            uncertainty_reason=unc,
            dependencies=deps,
            risks=risks,
            risk_level=rlevel,
            acceptance_criteria=ac,
        )
        db.add(req)
        req_objects.append(req)
        req_by_code[code] = req
    db.flush()

    # Ambiguity flags
    ambiguities = [
        AmbiguityFlag(
            project_id=project.id,
            term="modern",
            evidence_quote="Build a modern e-commerce website for my clothing brand.",
            evidence_start=DEMO_ECOMMERCE_REQUEST.find("modern"),
            evidence_end=DEMO_ECOMMERCE_REQUEST.find("modern") + 6,
            why_ambiguous="Subjective aesthetic label with no style guide, palette, or reference URLs.",
            possible_interpretations=[
                "Minimalist editorial layout with neutral tones",
                "Bold streetwear storefront with strong typography",
                "Reference-matched contemporary Shopify-like theme",
            ],
            severity="Medium",
        ),
        AmbiguityFlag(
            project_id=project.id,
            term="easy to use",
            evidence_quote="Make it easy to use and launch as soon as possible.",
            evidence_start=DEMO_ECOMMERCE_REQUEST.find("easy to use"),
            evidence_end=DEMO_ECOMMERCE_REQUEST.find("easy to use") + 11,
            why_ambiguous="No measurable UX flow target, device priority, or accessibility standard.",
            possible_interpretations=[
                "Mobile-first 3-step checkout with guest option",
                "WCAG 2.1 AA contrast and keyboard accessibility",
                "Guided non-technical admin interface",
            ],
            severity="Medium",
        ),
        AmbiguityFlag(
            project_id=project.id,
            term="as soon as possible",
            evidence_quote="Make it easy to use and launch as soon as possible.",
            evidence_start=DEMO_ECOMMERCE_REQUEST.find("as soon as possible"),
            evidence_end=DEMO_ECOMMERCE_REQUEST.find("as soon as possible") + 19,
            why_ambiguous="No calendar launch date or phased MVP boundary makes scheduling impossible.",
            possible_interpretations=[
                "2–3 week strict MVP launch",
                "5–6 week standard production launch",
                "Fixed seasonal drop/event deadline",
            ],
            severity="Critical",
        ),
    ]
    db.add_all(ambiguities)

    # Clarification questions
    questions_data = [
        ("REQ-013", "Critical Decisions", "Which payment provider, currencies, and payment methods (UPI, cards, wallets, COD) must be integrated?", "Which payment provider should customers use?", "Blocks checkout implementation, webhook security, and sandbox testing.", "Critical", "Cannot process online payments or finalize checkout architecture.", ["Razorpay (India: UPI, Cards, NetBanking)", "Stripe (Global Cards & Wallets)", "PayPal", "Razorpay + Cash on Delivery"]),
        ("REQ-010", "Timeline", "What concrete target launch date or MVP delivery window should we plan around?", "When do you need the website to go live?", "Determines realistic sprint scope and whether features should be phased.", "Critical", "Unrealistic launch promises and rushed QA.", ["3 weeks (strict MVP)", "6 weeks (standard launch)", "8–10 weeks (full custom build)", "Flexible based on features"]),
        ("REQ-012", "Features", "Should customers be able to check out as guests, or is account registration mandatory before paying?", "Should customers be able to checkout without creating an account?", "Directly impacts conversion, authentication flow, and order history.", "High", "Checkout redesign if changed mid-development.", ["Guest checkout + optional account", "Guest checkout only for MVP", "Account required to purchase"]),
        ("REQ-011", "Business Logic", "Which staff roles need admin access, and should permissions differ for products, orders, and refunds?", "Who should manage products and orders in the admin panel?", "Defines RBAC, audit safety, and admin authentication complexity.", "High", "Over-privileged staff access or permission rework.", ["Single owner/admin role", "Owner + Order fulfillment staff", "Full RBAC (Admin, Catalog, Support)"]),
        ("REQ-015", "Business Logic", "How should inventory levels, low-stock alerts, and out-of-stock products be handled?", "How should the system handle products that are out of stock?", "Prevents overselling and defines cart reservation behavior.", "High", "Customers could purchase unavailable items.", ["Show 'Out of Stock' and block checkout", "Hide out-of-stock products automatically", "Allow pre-orders / backorders", "Simple manual available toggle"]),
        ("REQ-014", "Integrations", "Which shipping/delivery provider or rate model (flat-rate, weight-based, free threshold) is needed?", "How will orders be shipped, and do you need live courier tracking?", "Determines checkout shipping fee calculation and fulfillment API work.", "High", "Incomplete checkout totals and manual shipping ops.", ["Shiprocket integration", "Flat-rate / Free above threshold", "FedEx / DHL API", "Manual status updates initially"]),
        ("REQ-017", "Features", "Which product variants (sizes, colors, SKUs, size chart) need to be supported per clothing item?", "Do your clothes come in multiple sizes and colors that need separate stock tracking?", "Clothing catalogs normally need a variant matrix; flat schemas require rework later.", "High", "Major database rework if added after initial build.", ["Sizes (S–XXL) + Color variants with per-SKU stock", "Sizes only", "Simple single-SKU products"]),
        ("REQ-018", "Acceptance Criteria", "What specific checks define successful completion ('done') for storefront, payments, and admin?", "How will we both verify each feature is finished and ready to launch?", "Creates an objective sign-off checklist and prevents handoff disputes.", "High", "Open-ended revisions and delayed project sign-off.", ["Test order in payment sandbox + mobile QA + admin CRUD", "Formal UAT checklist signed by client", "Staging demo approval"]),
        ("REQ-016", "Business Logic", "What is your return, size exchange, cancellation, and refund policy window?", "Can customers return, exchange, or cancel orders — and within how many days?", "Defines customer self-service and admin refund flows.", "Medium", "Post-launch disputes and missing refund tools.", ["7-day return & size exchange", "14-day return/refund policy", "No returns — exchange only", "Manual email-based handling"]),
        ("REQ-008", "Features", "Do you have brand guidelines (colors, logo, fonts) or 2–3 reference stores that capture 'modern'?", "Can you share 2–3 clothing websites whose look and style you love?", "Removes subjective design guesswork before UI implementation starts.", "Medium", "Multiple costly UI redesign rounds.", ["Minimalist editorial look", "Bold streetwear style", "Luxury boutique aesthetic", "Will share reference links"]),
        ("REQ-019", "Technical Requirements", "Do you already have a domain, hosting preference, or analytics/email provider?", "Do you already own the website domain and hosting account?", "Avoids launch-day delays waiting for DNS, SSL, and credentials.", "Medium", "Delayed production deployment.", ["Use Vercel + Render + existing domain", "Need help setting up domain & hosting", "Existing AWS / GCP account"]),
    ]

    q_objects = []
    for code, cat, qtxt, friendly, why, prio, risk, opts in questions_data:
        req = req_by_code.get(code)
        q = ClarificationQuestion(
            project_id=project.id,
            requirement_id=req.id if req else None,
            req_code=code,
            category=cat,
            question_text=qtxt,
            client_friendly_text=friendly,
            why_it_matters=why,
            priority=prio,
            risk_if_unanswered=risk,
            options=opts,
            status="PENDING",
        )
        db.add(q)
        q_objects.append(q)
    db.flush()

    # Calculate readiness using exact formula
    readiness = calculate_readiness(req_objects, q_objects)
    project.readiness_score = readiness["score"]
    project.readiness_band = readiness["band"]
    project.has_critical_blocker = readiness["has_critical_blocker"]
    project.status = "Blocked" if readiness["has_critical_blocker"] else "Needs Clarification"

    # Initial version snapshot
    version = ProjectVersion(
        project_id=project.id,
        version_number=1,
        label="v1 — Initial AI Intake Analysis",
        summary="Extracted 21 items (7 Confirmed, 5 Unclear, 7 Missing, 2 AI Suggestions) with verified source evidence.",
        readiness_score=readiness["score"],
        readiness_band=readiness["band"],
        has_critical_blocker=readiness["has_critical_blocker"],
        confirmed_count=readiness["confirmed_count"],
        unclear_count=readiness["unclear_count"],
        missing_count=readiness["missing_count"],
        diff_entries=[],
        snapshot={"note": "Baseline intake from WhatsApp message"},
    )
    db.add(version)

    # Initial Project Brief
    brief_data = generate_brief_payload(project, req_objects, ambiguities, [], q_objects, readiness)
    brief = ProjectBrief(
        project_id=project.id,
        title=brief_data["title"],
        sections=brief_data["sections"],
        checklist=brief_data["checklist"],
        version_number=1,
    )
    db.add(brief)

    # Sample pending scope change for demo richness
    sc = ScopeChange(
        project_id=project.id,
        batch_id="demo-batch-001",
        submitted_message="Hey, also can we add WhatsApp order notifications and promo coupon codes before launch?",
        previous_scope="Not currently in confirmed scope (Order Management only).",
        new_scope="Third-Party Integration & Promo Codes: Add WhatsApp order updates and discount coupon engine.",
        change_type="New Integration",
        evidence_quote="Hey, also can we add WhatsApp order notifications and promo coupon codes before launch?",
        potential_impact="Adds external messaging integration and checkout discount rules — evaluate against ASAP launch target.",
        timeline_impact="Suggestion: +5 to 9 days",
        complexity_impact="Suggestion: Medium (webhooks, coupon validation)",
        cost_impact="Suggestion: Moderate increase + WhatsApp API fees",
        dependency_impact="Checkout total engine, WhatsApp Business API credentials",
        risk_impact="Medium",
        approval_status="PENDING",
        reviewer_note="",
    )
    db.add(sc)

    db.add(
        ActivityLog(
            project_id=project.id,
            owner_id=user.id,
            action="analysis_completed",
            message=f"Demo project analyzed: {readiness['confirmed_count']} Confirmed, {readiness['unclear_count']} Unclear, {readiness['missing_count']} Missing. Readiness {readiness['score']}% (Critical blockers active).",
            metadata_json={"demo": True},
        )
    )

    # Second realistic sample project (partially clarified, higher readiness) for dashboard variety
    clinic_req_text = (
        "We need a simple clinic appointment booking portal for dental patients. "
        "Patients should pick a dentist, choose an available time slot, and receive confirmation email. "
        "Staff need a calendar view to mark appointments done or cancelled. "
        "Target launch is within 6 weeks using Stripe for booking deposits. "
        "Guest booking is allowed, but patients must log in to reschedule."
    )
    p2 = Project(
        owner_id=user.id,
        title="Dental Clinic Appointment Booking Portal",
        client_name="Dr. Maya Nair • BrightSmile",
        project_type="Booking Platform",
        original_request=clinic_req_text,
        source_channel="Email",
        summary=(
            "DEMO SAMPLE — A dental appointment booking portal with dentist selection, time-slot picking, "
            "email confirmations, staff calendar, Stripe deposit, and a 6-week launch window. Contains a "
            "detected UX clarification item (guest booking vs login to reschedule) and missing HIPAA/privacy details."
        ),
        objective="Automate dental appointment scheduling with deposit payments and staff calendar management.",
        target_users=["Dental patients", "Front-desk staff & dentists"],
        business_goals=["Reduce phone-based scheduling load", "Minimize no-shows via deposits"],
        deliverables_overview=["Patient booking flow", "Stripe deposit integration", "Email confirmations", "Staff calendar"],
        constraints=["6-week launch target", "Stripe deposit gateway specified"],
        exclusions=["Full electronic medical records (EMR) excluded — confirm."],
        ai_provider_used="demo-seed (verified evidence)",
        ai_consent_given=True,
        is_demo=False,
        current_version=2,
    )
    db.add(p2)
    db.flush()

    p2_raw = [
        ("REQ-001", "Dentist & Slot Selection", "Patients select a dentist and pick an available time slot.", "Functional", "Critical", 3.0, "CONFIRMED", "explicit", False, "pick a dentist, choose an available time slot", "Low"),
        ("REQ-002", "Email Confirmations", "Automated confirmation email sent after booking.", "Integrations", "High", 2.0, "CONFIRMED", "explicit", False, "receive confirmation email", "Low"),
        ("REQ-003", "Staff Calendar Management", "Staff can view schedule and mark appointments done or cancelled.", "Admin & Roles", "High", 2.5, "CONFIRMED", "explicit", False, "calendar view to mark appointments done or cancelled", "Low"),
        ("REQ-004", "Stripe Booking Deposits", "Collect refundable/non-refundable booking deposits via Stripe.", "Payments & Checkout", "Critical", 3.0, "CONFIRMED", "explicit", False, "using Stripe for booking deposits", "Medium"),
        ("REQ-005", "6-Week Delivery Window", "Launch target defined as within 6 weeks.", "Timeline & Delivery", "High", 2.5, "CONFIRMED", "explicit", False, "within 6 weeks", "Medium"),
        ("REQ-006", "Guest vs Login Reschedule Flow", "Guest booking allowed, but rescheduling requires login — clarify magic-link vs password account.", "Functional", "Medium", 2.0, "UNCLEAR", "inferred", False, "Guest booking is allowed, but patients must log in to reschedule", "Medium"),
        ("REQ-007", "Data Privacy & Retention Policy", "Patient contact/medical-adjacent data compliance expectations are missing.", "Governance", "High", 2.0, "MISSING", "missing_gap", False, "", "High"),
    ]
    p2_reqs = []
    for code, title, desc, cat, prio, wt, status, stype, blocker, quote, rlevel in p2_raw:
        ev = verify_evidence(clinic_req_text, quote, status)
        req = Requirement(
            project_id=p2.id,
            req_code=code,
            title=title,
            description=desc,
            category=cat,
            priority=prio,
            weight=wt,
            status=ev["status"],
            source_type=stype,
            is_ai_suggested=False,
            is_critical_blocker=blocker,
            human_approved=(status == "CONFIRMED"),
            evidence_quote=ev["evidence_quote"],
            evidence_verified=ev["evidence_verified"],
            evidence_start=ev["evidence_start"],
            evidence_end=ev["evidence_end"],
            evidence_note=ev["evidence_note"],
            confidence=0.92 if status == "CONFIRMED" else 0.65,
            risk_level=rlevel,
        )
        db.add(req)
        p2_reqs.append(req)
    db.flush()

    p2_c = ContradictionFlag(
        project_id=p2.id,
        title="Guest Booking vs Login Required for Rescheduling",
        statement_a="Guest booking is allowed.",
        statement_b="Patients must log in to reschedule.",
        source_a="Guest booking is allowed",
        source_b="patients must log in to reschedule",
        explanation="Patients who book as guests will not automatically have login credentials when trying to reschedule.",
        potential_impact="Confusion and extra support calls unless magic-link or post-booking account setup is defined.",
        suggested_clarification="Should guests receive a secure one-time reschedule link via email instead of creating a password account?",
        severity="Medium",
    )
    db.add(p2_c)
    p2_q = ClarificationQuestion(
        project_id=p2.id,
        requirement_id=p2_reqs[-1].id,
        req_code="REQ-007",
        category="Technical Requirements",
        question_text="What healthcare/privacy compliance standards (e.g., HIPAA, DPDP, GDPR) apply to patient data?",
        client_friendly_text="Are there specific patient privacy rules we must follow in your country?",
        why_it_matters="Affects encryption, retention, consent banners, and hosting selection.",
        priority="High",
        risk_if_unanswered="Regulatory exposure after launch.",
        options=["Standard GDPR/DPDP consent", "HIPAA compliance required", "No sensitive medical data stored"],
        status="PENDING",
    )
    db.add(p2_q)
    db.flush()

    r2 = calculate_readiness(p2_reqs, [p2_q])
    p2.readiness_score = r2["score"]
    p2.readiness_band = r2["band"]
    p2.has_critical_blocker = r2["has_critical_blocker"]
    p2.status = "Review Open Items" if r2["score"] >= 80 else "Needs Clarification"

    db.add(
        ProjectVersion(
            project_id=p2.id,
            version_number=1,
            label="v1 — Initial Intake",
            summary="Extracted baseline requirements from client email.",
            readiness_score=58.0,
            readiness_band="Clarification Needed",
            has_critical_blocker=True,
            confirmed_count=3,
            unclear_count=2,
            missing_count=2,
            diff_entries=[],
        )
    )
    db.add(
        ProjectVersion(
            project_id=p2.id,
            version_number=2,
            label="v2 — Reconciled Stripe & Timeline",
            summary="Client confirmed Stripe deposits and 6-week launch window.",
            readiness_score=r2["score"],
            readiness_band=r2["band"],
            has_critical_blocker=r2["has_critical_blocker"],
            confirmed_count=r2["confirmed_count"],
            unclear_count=r2["unclear_count"],
            missing_count=r2["missing_count"],
            diff_entries=[
                {"req_code": "REQ-004", "title": "Stripe Booking Deposits", "before_status": "MISSING", "after_status": "CONFIRMED", "after_summary": "Use Stripe for deposits", "client_approved": True, "blocker_cleared": True},
            ],
        )
    )

    p2_brief = generate_brief_payload(p2, p2_reqs, [], [p2_c], [p2_q], r2)
    db.add(
        ProjectBrief(
            project_id=p2.id,
            title=p2_brief["title"],
            sections=p2_brief["sections"],
            checklist=p2_brief["checklist"],
            version_number=2,
        )
    )

    db.commit()
    return user


def reset_demo_data(db: Session) -> User:
    """Restore the demo account's preloaded projects to pristine baseline state."""
    user = db.query(User).filter(User.email == settings.DEMO_USER_EMAIL).first()
    if user:
        db.query(ActivityLog).filter(ActivityLog.owner_id == user.id).delete()
        db.query(Project).filter(Project.owner_id == user.id).delete()
        db.commit()
    return seed_demo_data(db)
