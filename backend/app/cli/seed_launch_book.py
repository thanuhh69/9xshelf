"""
Seed the single launch book ('Python Programming: Zero to Project Builder', INR 149)
plus default roles and UPI settings into the configured database for development/launch readiness.
Idempotent: safe to run multiple times without creating duplicates.
"""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.cli.provision_admin import ensure_default_settings
from app.core.database import get_engine, init_engine
from app.core.security import ensure_default_roles
from app.models.catalog import Author, Book, BookAuthor, BookChapter, BookConcept, Category
from app.services.storage import upload_bytes


def _build_minimal_valid_pdf(title: str, pages: list[tuple[str, str]]) -> bytes:
    """Create a tiny standards-compliant multi-page PDF in pure Python for dev PDF.js testing."""
    objects: list[bytes] = []

    def add_obj(body: bytes) -> int:
        objects.append(body)
        return len(objects)

    def pdf_escape(s: str) -> str:
        return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    font_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    bold_font_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

    page_ids: list[int] = []
    # Reserve Kids placeholder later
    pages_obj_num = len(objects) + 1 + len(pages) * 2
    for idx, (heading, body) in enumerate(pages, start=1):
        lines = [
            "BT",
            f"/F2 18 Tf 60 740 Td ({pdf_escape(title)}) Tj",
            f"/F2 14 Tf 0 -34 Td ({pdf_escape(heading)}) Tj",
            f"/F1 11 Tf 0 -28 Td ({pdf_escape(body)}) Tj",
            f"/F1 9 Tf 0 -520 Td (9X Shelf by Quantum9X - Page {idx} of {len(pages)}) Tj",
            "ET",
        ]
        stream = "\n".join(lines).encode("latin-1", errors="replace")
        content_id = add_obj(
            f"<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"\nendstream"
        )
        page_id = add_obj(
            f"<< /Type /Page /Parent {pages_obj_num} 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 {font_id} 0 R /F2 {bold_font_id} 0 R >> >> "
            f"/Contents {content_id} 0 R >>".encode("ascii")
        )
        page_ids.append(page_id)

    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    actual_pages_id = add_obj(
        f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode("ascii")
    )
    assert actual_pages_id == pages_obj_num
    catalog_id = add_obj(f"<< /Type /Catalog /Pages {actual_pages_id} 0 R >>".encode("ascii"))

    buf = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(buf))
        buf.extend(f"{idx} 0 obj\n".encode("ascii"))
        buf.extend(obj)
        buf.extend(b"\nendobj\n")

    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(buf)


def seed_launch_book(db: Session, *, attach_dev_pdf: bool = True) -> Book:
    ensure_default_roles(db)
    ensure_default_settings(db)

    cat = db.scalar(select(Category).where(Category.slug == "python-programming"))
    if cat is None:
        cat = Category(
            name="Python & Programming",
            slug="python-programming",
            description=(
                "Foundational programming languages, clean code habits, and real-world project "
                "architecture for engineering students and freshers."
            ),
            display_order=1,
            is_active=True,
        )
        db.add(cat)
        db.flush()

    author = db.scalar(select(Author).where(Author.slug == "quantum9x-editorial"))
    if author is None:
        author = Author(
            name="Quantum9X Editorial",
            slug="quantum9x-editorial",
            bio="Original engineering handbooks crafted by Quantum9X for students and freshers in India.",
        )
        db.add(author)
        db.flush()

    slug = "python-programming-zero-to-project-builder"
    book = db.scalar(select(Book).where(Book.slug == slug))
    if book is not None:
        return book

    original_pdf_path = None
    preview_pdf_path = None
    preview_pdf_url = None
    if attach_dev_pdf:
        full_pdf = _build_minimal_valid_pdf(
            "Python Programming: Zero to Project Builder",
            [
                ("Chapter 1: Python Engineering Workspace", "Setting up virtual environments, clean project structure, and repeatable runs."),
                ("Chapter 2: Variables, Types & Control Flow", "Dynamic typing, clear conditionals, loops, and readable comprehensions."),
                ("Chapter 3: Core Data Structures", "Choosing lists, tuples, dictionaries, and sets for speed and clarity."),
                ("Chapter 4: Functions & Type Hints", "Separating pure calculation logic from I/O boundaries for effortless testing."),
                ("Chapter 5: Files, CSVs & JSON", "Context managers, pathlib, and reliable data pipelines."),
            ],
        )
        original_pdf_path, _ = upload_bytes(
            data=full_pdf,
            content_type="application/pdf",
            folder="books/originals",
            original_filename="python-zero-to-project-builder.pdf",
            is_private=True,
        )
        preview_pdf = _build_minimal_valid_pdf(
            "Python Programming: Zero to Project Builder (Public Preview)",
            [
                ("Preview Page 1: Why Most Beginners Stall", "Learning decomposition by building concrete software step by step."),
                ("Preview Page 2: Dictionaries as Fast Indexes", "Using hash maps for O(1) average student record lookups."),
                ("Preview Page 3: Pure Functions & Testing", "Isolating side effects so your Python tools remain easy to maintain."),
            ],
        )
        preview_pdf_path, preview_pdf_url = upload_bytes(
            data=preview_pdf,
            content_type="application/pdf",
            folder="books/previews",
            original_filename="python-zero-to-project-preview.pdf",
            is_private=False,
        )

    book = Book(
        slug=slug,
        title="Python Programming: Zero to Project Builder",
        subtitle="A structured, project-first guide from syntax fundamentals to deployable CLI, automation, and API tools.",
        short_summary=(
            "Master modern Python step by step — from clean data structures and functions to modular "
            "architecture and three portfolio-ready projects built for Indian engineering students and freshers."
        ),
        description=(
            "Designed specifically for college students, engineering learners, and self-taught freshers in India, "
            "Python Programming: Zero to Project Builder bridges the gap between memorizing syntax and shipping "
            "real software. Every chapter pairs crisp mental models with hands-on exercises, debugging checklists, "
            "and clean engineering practices — culminating in practical projects you can confidently explain in technical interviews."
        ),
        category_id=cat.id,
        price_inr=Decimal("149.00"),
        discount_price_inr=None,
        language="English",
        page_count=248,
        isbn=None,
        edition_label="Launch Digital Edition",
        accent_color="#D6AE63",
        original_pdf_path=original_pdf_path,
        preview_pdf_path=preview_pdf_path,
        preview_pdf_url=preview_pdf_url,
        rights_confirmed=bool(attach_dev_pdf),
        is_featured=True,
        is_published=True,
        is_archived=False,
        published_at=datetime.now(timezone.utc),
        preview_pages_json=[
            {
                "pageNumber": 1,
                "chapterTitle": "Chapter 1 · Engineering Mindset",
                "heading": "Why Most Beginners Stall After Syntax",
                "paragraphs": [
                    "Knowing how to write a for-loop or define a dictionary is only the first ten percent of programming. Most students watch hours of syntax tutorials yet feel stuck the moment they open a blank editor to build something of their own.",
                    "The missing bridge is problem decomposition: learning how to break an unfamiliar task into small, verifiable pieces with clear inputs and outputs. Throughout this book, every concept is introduced only when a concrete project needs it.",
                ],
                "takeaway": "Rule 1 of Project Building: never write fifty lines before verifying the first five work on real input.",
            },
            {
                "pageNumber": 2,
                "chapterTitle": "Chapter 3 · Core Data Structures",
                "heading": "Dictionaries as Fast Lookup Indexes",
                "paragraphs": [
                    "When scanning a list of ten thousand student records, checking membership one item at a time slows down linearly. Indexing those same records by roll number in a dictionary turns lookup into an average constant-time operation.",
                    "Before reaching for nested loops, ask whether a dictionary or set can represent the relationship directly. Clean data modeling eliminates entire categories of messy code.",
                ],
                "codeSnippet": {
                    "language": "python",
                    "caption": "Listing 3.4 — O(1) average lookup by student ID",
                    "code": 'students = {\n    "CS2026-01": {"name": "Aarav", "cgpa": 8.7},\n    "CS2026-02": {"name": "Diya", "cgpa": 9.1},\n}\n\nrecord = students.get("CS2026-02")\nif record:\n    print(f"{record[\'name\']} — CGPA {record[\'cgpa\']}")',
                },
            },
            {
                "pageNumber": 3,
                "chapterTitle": "Chapter 4 · Modular Functions",
                "heading": "Separate Pure Logic from Side Effects",
                "paragraphs": [
                    "A function that reads user input, calculates totals, and writes to disk all at once is notoriously painful to debug or test. Separate pure calculation functions from I/O boundaries.",
                    "When your core logic accepts plain Python data and returns plain Python data, testing edge cases takes milliseconds and requires zero manual typing.",
                ],
                "codeSnippet": {
                    "language": "python",
                    "caption": "Listing 4.2 — Pure, type-annotated pricing helper",
                    "code": 'def apply_student_discount(price_inr: float, percent: float) -> float:\n    if not 0 <= percent <= 100:\n        raise ValueError("Discount percent must be between 0 and 100")\n    return round(price_inr * (1 - percent / 100), 2)',
                },
            },
            {
                "pageNumber": 4,
                "chapterTitle": "Chapter 6 · Defensive Engineering",
                "heading": "Fail Loudly at the Boundary, Recover Gracefully",
                "paragraphs": [
                    "Silent failures are the hardest bugs to diagnose in production. Avoid bare except blocks that swallow unexpected errors and leave your application in a corrupted state.",
                    "Catch only the specific exception you know how to handle—such as a missing file or invalid user input—log the context clearly, and let genuinely unexpected bugs surface immediately during development.",
                ],
                "takeaway": "This excerpt is served strictly from the dedicated public preview. Full original PDFs are unlocked privately in My Library after verified UPI purchase.",
            },
        ],
    )
    db.add(book)
    db.flush()

    db.add(BookAuthor(book_id=book.id, author_id=author.id, display_order=0))

    concepts_data = [
        (1, "Python Execution Model & Clean Environment Setup", "Understand how the Python interpreter executes bytecode and isolate dependencies with virtual environments from day one.", "Chapter 1"),
        (2, "Choosing the Right Built-in Data Structures", "Compare lists, tuples, dictionaries, and sets by lookup complexity so your programs stay readable and fast.", "Chapter 3"),
        (3, "Writing Modular, Reusable Functions", "Design pure functions with type hints, default arguments, and clear docstrings that scale cleanly across multi-file projects.", "Chapter 4"),
        (4, "Files, JSON & Real-World Data Parsing", "Read, transform, and safely persist CSV and JSON datasets using context managers without leaking file handles.", "Chapter 5"),
        (5, "Defensive Error Handling & Debugging", "Catch specific exceptions, raise meaningful domain errors, and trace bugs methodically instead of guessing.", "Chapter 6"),
        (6, "Practical Object-Oriented Design", "Model real entities using dataclasses, composition over inheritance, and clean encapsulation without over-engineering.", "Chapter 7"),
        (7, "Working with HTTP APIs & Automation Scripts", "Consume REST APIs reliably with timeouts, retries, and structured response validation for everyday workflow automation.", "Chapter 8"),
        (8, "Testing, Packaging & Portfolio Presentation", "Write automated Pytest unit tests, structure a clean GitHub repository, and ship three explainable capstone projects.", "Chapter 10"),
    ]
    for order_idx, title, summary, ch in concepts_data:
        db.add(
            BookConcept(
                book_id=book.id,
                order_index=order_idx,
                title=title,
                summary=summary,
                chapter_label=ch,
            )
        )

    chapters_data = [
        (1, "Setting Up Your Python Engineering Workspace", "Installing Python 3.12+, virtual environments, VS Code workflows, and running your first script.", 1),
        (2, "Variables, Types & Control Flow with Clarity", "Dynamic typing, truthiness, loops, comprehensions, and writing readable branching logic.", 24),
        (3, "Core Data Structures in Practice", "Lists, tuples, dicts, sets, mutability pitfalls, and choosing structures for speed and clarity.", 52),
        (4, "Functions, Scope & Type Annotations", "Decomposing problems into small testable units with modern Python typing.", 84),
        (5, "Working with Files, CSVs & JSON", "Pathlib, safe file I/O, structured serialization, and building a local expense tracker.", 112),
        (6, "Exceptions, Logging & Systematic Debugging", "Moving beyond print statements to structured logging and predictable error boundaries.", 138),
        (7, "Object-Oriented Python & Dataclasses", "Designing domain models cleanly using dataclasses, methods, and composition.", 160),
        (8, "Consuming Web APIs & Task Automation", "Making HTTP requests, handling status codes, and automating repetitive student workflows.", 186),
        (9, "Writing Automated Tests with Pytest", "Unit tests, fixtures, edge-case coverage, and refactoring with confidence.", 210),
        (10, "Capstone: Shipping Your Project Portfolio", "Structuring a complete CLI + API project with documentation ready for fresher interviews.", 228),
    ]
    for num, title, summary, start_p in chapters_data:
        db.add(
            BookChapter(
                book_id=book.id,
                chapter_number=num,
                title=title,
                summary=summary,
                start_page=start_p,
            )
        )

    db.commit()
    db.refresh(book)
    return book


def main() -> None:
    engine = get_engine() or init_engine()
    if engine is None:
        raise RuntimeError("DATABASE_URL is not configured")
    with Session(engine) as db:
        book = seed_launch_book(db, attach_dev_pdf=True)
        print(f"Seeded launch book: {book.title} (slug={book.slug}, price=INR {book.price_inr})")


if __name__ == "__main__":
    main()
