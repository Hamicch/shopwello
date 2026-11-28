"""CSV parsing + validation for the admin-operated product upload.

Pure module: no DB access, no network, no FastAPI types. Takes bytes (the
uploaded file) and returns either `ParsedRow`s ready to be persisted or a
list of `RowError`s pinned to line numbers so the admin UI can show a
fixable diff against their source file.

Why split this out of the router:
  - The parser is the most subtle part of the upload flow (typed coercion,
    duplicate detection, category normalisation). Isolating it means a
    review only needs to scan ~200 lines instead of a ~400 line router.
  - It's side-effect free, so adding unit tests later (when we decide to
    invest in backend tests) is trivial.

Strictness contract (v1, Lite MVP):
  - Parsing is **atomic at validation time**: if any row has an error, the
    whole batch is rejected. Admin fixes the CSV and retries. Partial writes
    would leave an audit trail that's painful to reconcile during the
    testing window.
  - Categories that don't match `PRODUCT_CATEGORIES` are coerced to
    `"Other"` and flagged as a warning (non-fatal). This is a deliberate
    lenient choice: retailers WILL fat-finger categories, and blocking the
    whole upload on a typo is worse than normalising it.
  - Duplicate SKU within the same file is a hard error — if admin wants to
    update stock for one SKU, they should do it in one row.
"""
from __future__ import annotations

import csv
import io
from dataclasses import dataclass, field
from typing import Iterable

from shopwello.constants import PRODUCT_CATEGORIES

# Canonical column names on the CSV header, lower-cased. The parser is
# case-insensitive and whitespace-trims headers before comparing.
REQUIRED_COLUMNS: tuple[str, ...] = (
    "title",
    "description",
    "category",
    "price_kobo",
    "stock",
    "image_urls",
)
OPTIONAL_COLUMNS: tuple[str, ...] = (
    "sku",
    "status",  # 'active' | 'inactive' — defaults to 'active'
)
ALL_KNOWN_COLUMNS = frozenset(REQUIRED_COLUMNS + OPTIONAL_COLUMNS)

# Upper bounds to keep a single upload from DoS'ing us or the embedding
# budget. If a retailer legitimately has more products than this they can
# be split into multiple uploads; for now Lite MVP retailers are well under.
MAX_ROWS = 500
MAX_TITLE_LEN = 200
MAX_DESCRIPTION_LEN = 4000
MAX_IMAGE_URL_LEN = 1000
MAX_SKU_LEN = 64

# Reasonable kobo bounds. A price of <= 0 is almost always a parsing mistake
# (retailer wrote "1000" meaning naira); the upper bound catches the other
# direction ("write it in kobo" → they added two extra zeros by reflex).
MIN_PRICE_KOBO = 1
MAX_PRICE_KOBO = 100_000_000_000  # 1 billion naira — sanity upper bound

_CATEGORY_SET = frozenset(c.lower() for c in PRODUCT_CATEGORIES)


@dataclass(frozen=True)
class ParsedRow:
    """A validated, typed row ready to upsert into `public.products`."""

    title: str
    description: str
    category: str
    price_kobo: int
    stock: int
    image_url: str  # primary image; additional URLs stored via future extension
    sku: str | None
    is_active: bool
    # The CSV can carry multiple image URLs; we persist only the first in
    # `products.image_url` for now (the schema is single-image in Lite MVP).
    # Extras are retained so we can ship a variants/images migration later
    # without re-parsing the source CSV.
    extra_image_urls: tuple[str, ...] = field(default_factory=tuple)


@dataclass(frozen=True)
class RowError:
    """An error pinned to a CSV source line.

    `line` is 1-indexed and counts the header row as 1, so errors line up
    with what the admin sees when they open the file in a spreadsheet.
    """

    line: int
    message: str


@dataclass(frozen=True)
class ParseWarning:
    line: int
    message: str


@dataclass(frozen=True)
class ParseResult:
    rows: list[ParsedRow]
    warnings: list[ParseWarning]
    errors: list[RowError]

    @property
    def ok(self) -> bool:
        return not self.errors


def _normalise_header(name: str) -> str:
    return name.strip().lower()


def _coerce_int(raw: str, field_name: str, line: int) -> tuple[int | None, RowError | None]:
    stripped = raw.strip().replace(",", "")
    if not stripped:
        return None, RowError(line, f"{field_name} is required")
    try:
        value = int(stripped)
    except ValueError:
        return None, RowError(line, f"{field_name} must be a whole number (got {raw!r})")
    return value, None


def _split_image_urls(raw: str) -> list[str]:
    """Split on `;` (primary) or `|` (fallback — retailers use both).

    Trims whitespace and drops empties so a trailing delimiter doesn't
    become a bogus empty URL.
    """
    if not raw:
        return []
    # Normalise both delimiters to `;` then split.
    unified = raw.replace("|", ";")
    parts = [p.strip() for p in unified.split(";")]
    return [p for p in parts if p]


def _looks_like_url(value: str) -> bool:
    """Minimal URL sanity check.

    Not a full RFC 3986 validator — the goal is to catch "retailer pasted
    a filename" class mistakes, not to be bulletproof. The real image
    fetch happens client-side when the product card renders; if it's
    broken there the admin will see it on the preview and re-upload.
    """
    lowered = value.strip().lower()
    return lowered.startswith("http://") or lowered.startswith("https://")


def parse_products_csv(data: bytes) -> ParseResult:
    """Parse an uploaded products CSV.

    Returns a `ParseResult` with validated rows, soft warnings (category
    coercions etc.), and hard errors. The router rejects the request if
    `errors` is non-empty.
    """
    errors: list[RowError] = []
    warnings: list[ParseWarning] = []
    rows: list[ParsedRow] = []

    try:
        text = data.decode("utf-8-sig")  # strip BOM Excel loves to add
    except UnicodeDecodeError:
        return ParseResult(
            rows=[],
            warnings=[],
            errors=[RowError(1, "File is not UTF-8. Save as CSV (UTF-8) and retry.")],
        )

    reader = csv.reader(io.StringIO(text))
    try:
        header_row = next(reader)
    except StopIteration:
        return ParseResult(
            rows=[],
            warnings=[],
            errors=[RowError(1, "CSV is empty.")],
        )

    headers = [_normalise_header(h) for h in header_row]
    missing = [c for c in REQUIRED_COLUMNS if c not in headers]
    if missing:
        return ParseResult(
            rows=[],
            warnings=[],
            errors=[
                RowError(1, f"Missing required column(s): {', '.join(missing)}"),
            ],
        )

    unknown = [h for h in headers if h and h not in ALL_KNOWN_COLUMNS]
    for h in unknown:
        warnings.append(
            ParseWarning(1, f"Ignoring unknown column {h!r}")
        )

    # Header was line 1; data rows start at line 2.
    seen_skus: dict[str, int] = {}

    for offset, raw_row in enumerate(reader, start=2):
        if offset - 1 > MAX_ROWS:
            errors.append(
                RowError(
                    offset,
                    f"Too many rows. Lite MVP caps uploads at {MAX_ROWS} per batch.",
                )
            )
            break

        # Skip fully-empty rows — spreadsheets often produce them at EOF.
        if not any(cell.strip() for cell in raw_row):
            continue

        cells = dict(zip(headers, raw_row, strict=False))

        title = (cells.get("title") or "").strip()
        description = (cells.get("description") or "").strip()
        category_raw = (cells.get("category") or "").strip()
        image_raw = (cells.get("image_urls") or "").strip()
        sku_raw = (cells.get("sku") or "").strip() or None
        status_raw = (cells.get("status") or "active").strip().lower() or "active"

        if not title:
            errors.append(RowError(offset, "title is required"))
        elif len(title) > MAX_TITLE_LEN:
            errors.append(
                RowError(offset, f"title longer than {MAX_TITLE_LEN} characters")
            )

        if not description:
            errors.append(RowError(offset, "description is required"))
        elif len(description) > MAX_DESCRIPTION_LEN:
            errors.append(
                RowError(
                    offset, f"description longer than {MAX_DESCRIPTION_LEN} characters"
                )
            )

        if not category_raw:
            errors.append(RowError(offset, "category is required"))
            category = "Other"
        elif category_raw.lower() not in _CATEGORY_SET:
            category = "Other"
            warnings.append(
                ParseWarning(
                    offset,
                    f"Unknown category {category_raw!r} — coerced to 'Other'",
                )
            )
        else:
            # Canonicalise case to match the seed list.
            idx = [c.lower() for c in PRODUCT_CATEGORIES].index(category_raw.lower())
            category = PRODUCT_CATEGORIES[idx]

        price_kobo, price_err = _coerce_int(
            cells.get("price_kobo") or "", "price_kobo", offset
        )
        if price_err:
            errors.append(price_err)
        elif price_kobo is not None:
            if price_kobo < MIN_PRICE_KOBO:
                errors.append(
                    RowError(
                        offset,
                        f"price_kobo must be at least {MIN_PRICE_KOBO} kobo",
                    )
                )
            elif price_kobo > MAX_PRICE_KOBO:
                errors.append(
                    RowError(
                        offset,
                        "price_kobo looks implausibly high — double-check the zeros",
                    )
                )

        stock, stock_err = _coerce_int(cells.get("stock") or "", "stock", offset)
        if stock_err:
            errors.append(stock_err)
        elif stock is not None and stock < 0:
            errors.append(RowError(offset, "stock must be zero or positive"))

        images = _split_image_urls(image_raw)
        if not images:
            errors.append(RowError(offset, "image_urls is required (at least one URL)"))
        else:
            bad = [u for u in images if not _looks_like_url(u) or len(u) > MAX_IMAGE_URL_LEN]
            if bad:
                errors.append(
                    RowError(
                        offset,
                        f"image_urls contains invalid URL(s): {', '.join(bad[:2])}"
                        + ("…" if len(bad) > 2 else ""),
                    )
                )

        if sku_raw and len(sku_raw) > MAX_SKU_LEN:
            errors.append(
                RowError(offset, f"sku longer than {MAX_SKU_LEN} characters")
            )

        if sku_raw:
            prior_line = seen_skus.get(sku_raw)
            if prior_line is not None:
                errors.append(
                    RowError(
                        offset,
                        f"Duplicate sku {sku_raw!r} (first seen on line {prior_line})",
                    )
                )
            else:
                seen_skus[sku_raw] = offset

        if status_raw not in ("active", "inactive"):
            errors.append(
                RowError(
                    offset,
                    f"status must be 'active' or 'inactive' (got {status_raw!r})",
                )
            )

        # Only materialise a ParsedRow when the row has no errors attributed
        # to it. We still continue parsing so the admin sees every problem
        # in one response instead of fixing them one-at-a-time.
        if any(e.line == offset for e in errors):
            continue

        assert price_kobo is not None and stock is not None  # checked above

        rows.append(
            ParsedRow(
                title=title,
                description=description,
                category=category,
                price_kobo=price_kobo,
                stock=stock,
                image_url=images[0],
                extra_image_urls=tuple(images[1:]),
                sku=sku_raw,
                is_active=(status_raw == "active"),
            )
        )

    return ParseResult(rows=rows, warnings=warnings, errors=errors)


def embedding_text(row: ParsedRow) -> str:
    """Text fed to the embedding model for a parsed row.

    Mirrors `embeddings.embed_product` so retrieval quality is consistent
    whether a product was CSV-uploaded or re-embedded via the single-product
    endpoint.
    """
    return f"{row.title} {row.description} {row.category}"[:8000]


def iter_embedding_texts(rows: Iterable[ParsedRow]) -> list[str]:
    return [embedding_text(r) for r in rows]
