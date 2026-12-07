"""Recursive-descent boolean & faceted job search query parser and evaluator."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Dict, Iterable, List, Optional, Sequence, Set, Tuple, Union


DIRECTIVE_RE = re.compile(
    r"^(?P<neg>-)?(?P<field>workMode|level|type|skills|skill|company|location|postedWithin|visa|agency|salary)"
    r"(?P<op>>=|<=|:)(?P<val>.+)$",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class TermNode:
    value: str
    exact: bool = False
    field_scope: Optional[str] = None


@dataclass(frozen=True)
class NotNode:
    child: "QueryAstNode"


@dataclass(frozen=True)
class AndNode:
    left: "QueryAstNode"
    right: "QueryAstNode"


@dataclass(frozen=True)
class OrNode:
    left: "QueryAstNode"
    right: "QueryAstNode"


QueryAstNode = Union[TermNode, NotNode, AndNode, OrNode]


@dataclass
class FieldDirective:
    field: str
    operator: str
    value: str
    negated: bool = False


@dataclass
class Token:
    kind: str  # LPAREN, RPAREN, AND, OR, NOT, TERM
    value: str
    exact: bool = False
    field_scope: Optional[str] = None


@dataclass
class ParsedSearchQuery:
    raw_query: str
    ast: Optional[QueryAstNode]
    directives: List[FieldDirective] = field(default_factory=list)
    positive_terms: List[str] = field(default_factory=list)
    excluded_terms: List[str] = field(default_factory=list)
    exact_phrases: List[str] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


DEFAULT_SYNONYMS: Dict[str, Tuple[str, ...]] = {
    "typescript": ("ts", "ts-node"),
    "kubernetes": ("k8s", "eks", "gke", "aks"),
    "postgresql": ("postgres", "psql", "pg"),
    "javascript": ("js", "ecmascript", "es6"),
    "backend": ("server", "api", "distributed systems"),
    "frontend": ("ui", "client-side", "web ui"),
    "ml": ("machine learning", "deep learning", "ai"),
    "devops": ("sre", "site reliability", "platform engineering"),
}


def _strip_quotes(val: str) -> str:
    if len(val) >= 2 and ((val[0] == '"' and val[-1] == '"') or (val[0] == "'" and val[-1] == "'")):
        return val[1:-1].strip()
    return val.strip()


def tokenize_query(raw_query: str) -> Tuple[List[Token], List[FieldDirective], List[str]]:
    """Tokenize boolean search query while peeling out structured field directives."""
    tokens: List[Token] = []
    directives: List[FieldDirective] = []
    warnings: List[str] = []

    i = 0
    n = len(raw_query)

    while i < n:
        ch = raw_query[i]
        if ch.isspace():
            i += 1
            continue
        if ch == "(":
            tokens.append(Token(kind="LPAREN", value="("))
            i += 1
            continue
        if ch == ")":
            tokens.append(Token(kind="RPAREN", value=")"))
            i += 1
            continue
        if ch == '"':
            i += 1
            buf: List[str] = []
            while i < n and raw_query[i] != '"':
                buf.append(raw_query[i])
                i += 1
            if i < n and raw_query[i] == '"':
                i += 1
            else:
                warnings.append("Unclosed quotation mark in search query; auto-closed at end.")
            phrase = "".join(buf).strip().lower()
            if phrase:
                tokens.append(Token(kind="TERM", value=phrase, exact=True))
            continue

        buf = []
        in_inner_quote = False
        while i < n:
            cur = raw_query[i]
            if cur == '"':
                in_inner_quote = not in_inner_quote
                buf.append(cur)
                i += 1
                continue
            if not in_inner_quote and (cur.isspace() or cur in "()"):
                break
            buf.append(cur)
            i += 1

        word = "".join(buf)
        upper = word.upper()
        if upper == "AND":
            tokens.append(Token(kind="AND", value="AND"))
            continue
        if upper == "OR":
            tokens.append(Token(kind="OR", value="OR"))
            continue
        if upper == "NOT":
            tokens.append(Token(kind="NOT", value="NOT"))
            continue

        dir_match = DIRECTIVE_RE.match(word)
        if dir_match:
            field_name = dir_match.group("field").lower()
            op = dir_match.group("op")
            raw_val = _strip_quotes(dir_match.group("val"))
            negated = bool(dir_match.group("neg"))
            op_norm = "gte" if op == ">=" else ("lte" if op == "<=" else "eq")
            if field_name == "skill":
                field_name = "skills"
            for part in raw_val.split(","):
                cleaned_part = part.strip()
                if cleaned_part:
                    directives.append(
                        FieldDirective(
                            field=field_name,
                            operator=op_norm,
                            value=cleaned_part.lower(),
                            negated=negated,
                        )
                    )
            continue

        if word.startswith("-") and len(word) > 1:
            tokens.append(Token(kind="NOT", value="NOT"))
            tokens.append(Token(kind="TERM", value=word[1:].lower(), exact=False))
            continue

        if ":" in word and not word.startswith("http"):
            scope, term_val = word.split(":", 1)
            cleaned_val = _strip_quotes(term_val).lower()
            if cleaned_val:
                tokens.append(Token(kind="TERM", value=cleaned_val, exact=False, field_scope=scope.lower()))
            continue

        tokens.append(Token(kind="TERM", value=word.lower(), exact=False))

    return tokens, directives, warnings


class _BooleanParser:
    def __init__(self, tokens: Sequence[Token]) -> None:
        self.tokens = tokens
        self.pos = 0
        self.warnings: List[str] = []

    def peek(self) -> Optional[Token]:
        if self.pos < len(self.tokens):
            return self.tokens[self.pos]
        return None

    def consume(self) -> Optional[Token]:
        tok = self.peek()
        if tok is not None:
            self.pos += 1
        return tok

    def parse(self) -> Optional[QueryAstNode]:
        if not self.tokens:
            return None
        node = self._parse_or()
        if self.pos < len(self.tokens):
            self.warnings.append("Extra trailing tokens ignored after closing parenthesis.")
        return node

    def _parse_or(self) -> Optional[QueryAstNode]:
        left = self._parse_and()
        while self.peek() and self.peek().kind == "OR":  # type: ignore[union-attr]
            self.consume()
            right = self._parse_and()
            if left and right:
                left = OrNode(left=left, right=right)
            elif right:
                left = right
        return left

    def _parse_and(self) -> Optional[QueryAstNode]:
        left = self._parse_not()
        while True:
            nxt = self.peek()
            if nxt is None or nxt.kind in ("OR", "RPAREN"):
                break
            if nxt.kind == "AND":
                self.consume()
            right = self._parse_not()
            if left and right:
                left = AndNode(left=left, right=right)
            elif right:
                left = right
            else:
                break
        return left

    def _parse_not(self) -> Optional[QueryAstNode]:
        nxt = self.peek()
        if nxt and nxt.kind == "NOT":
            self.consume()
            child = self._parse_not()
            if child is None:
                self.warnings.append("Dangling NOT operator ignored.")
                return None
            return NotNode(child=child)
        return self._parse_primary()

    def _parse_primary(self) -> Optional[QueryAstNode]:
        nxt = self.peek()
        if nxt is None:
            return None
        if nxt.kind == "LPAREN":
            self.consume()
            inner = self._parse_or()
            closing = self.peek()
            if closing and closing.kind == "RPAREN":
                self.consume()
            else:
                self.warnings.append("Missing closing parenthesis in boolean expression.")
            return inner
        if nxt.kind == "TERM":
            self.consume()
            return TermNode(value=nxt.value, exact=nxt.exact, field_scope=nxt.field_scope)
        self.consume()
        self.warnings.append(f"Unexpected operator token '{nxt.value}' skipped.")
        return self._parse_primary()


def _collect_terms(
    node: Optional[QueryAstNode],
    negated: bool,
    positives: List[str],
    negatives: List[str],
    exacts: List[str],
) -> None:
    if node is None:
        return
    if isinstance(node, TermNode):
        if negated:
            negatives.append(node.value)
        else:
            positives.append(node.value)
            if node.exact:
                exacts.append(node.value)
        return
    if isinstance(node, NotNode):
        _collect_terms(node.child, not negated, positives, negatives, exacts)
        return
    if isinstance(node, (AndNode, OrNode)):
        _collect_terms(node.left, negated, positives, negatives, exacts)
        _collect_terms(node.right, negated, positives, negatives, exacts)


def parse_job_search_query(raw_query: str) -> ParsedSearchQuery:
    """Parse a boolean + faceted job query string into AST and field directives."""
    tokens, directives, tok_warnings = tokenize_query(raw_query.strip())
    parser = _BooleanParser(tokens)
    ast = parser.parse()
    positives: List[str] = []
    negatives: List[str] = []
    exacts: List[str] = []
    _collect_terms(ast, False, positives, negatives, exacts)
    return ParsedSearchQuery(
        raw_query=raw_query,
        ast=ast,
        directives=directives,
        positive_terms=list(dict.fromkeys(positives)),
        excluded_terms=list(dict.fromkeys(negatives)),
        exact_phrases=list(dict.fromkeys(exacts)),
        warnings=[*tok_warnings, *parser.warnings],
    )


def expand_term_with_synonyms(
    term: str,
    custom_synonyms: Optional[Dict[str, Iterable[str]]] = None,
) -> Set[str]:
    """Expand a search term using built-in and custom domain synonyms."""
    low = term.lower().strip()
    expanded: Set[str] = {low}
    for canonical, syns in DEFAULT_SYNONYMS.items():
        if low == canonical or low in syns:
            expanded.add(canonical)
            expanded.update(syns)
    if custom_synonyms:
        for canonical, syns in custom_synonyms.items():
            c_low = canonical.lower()
            s_low = {s.lower() for s in syns}
            if low == c_low or low in s_low:
                expanded.add(c_low)
                expanded.update(s_low)
    return expanded


def evaluate_ast_against_document(
    node: Optional[QueryAstNode],
    fields: Dict[str, str],
    use_synonyms: bool = True,
) -> Tuple[bool, List[str]]:
    """Evaluate parsed boolean AST against a candidate job document dictionary."""
    if node is None:
        return True, []

    full_text = " ".join(fields.values()).lower()

    if isinstance(node, TermNode):
        target_text = fields.get(node.field_scope, full_text).lower() if node.field_scope else full_text
        if node.exact:
            matched = node.value in target_text
            return matched, ([node.value] if matched else [])
        candidates = expand_term_with_synonyms(node.value) if use_synonyms else {node.value}
        for candidate in candidates:
            if candidate in target_text:
                return True, [candidate]
        return False, []

    if isinstance(node, NotNode):
        child_match, _ = evaluate_ast_against_document(node.child, fields, use_synonyms)
        return (not child_match), []

    if isinstance(node, AndNode):
        l_ok, l_hits = evaluate_ast_against_document(node.left, fields, use_synonyms)
        if not l_ok:
            return False, []
        r_ok, r_hits = evaluate_ast_against_document(node.right, fields, use_synonyms)
        if not r_ok:
            return False, []
        return True, list(dict.fromkeys([*l_hits, *r_hits]))

    if isinstance(node, OrNode):
        l_ok, l_hits = evaluate_ast_against_document(node.left, fields, use_synonyms)
        r_ok, r_hits = evaluate_ast_against_document(node.right, fields, use_synonyms)
        if l_ok or r_ok:
            return True, list(dict.fromkeys([*l_hits, *r_hits]))
        return False, []

    return True, []


def compile_fts5_match_expression(parsed: ParsedSearchQuery) -> str:
    """Compile positive AST terms into a safe SQLite FTS5 MATCH string."""
    if not parsed.positive_terms:
        return ""
    safe_clauses: List[str] = []
    for term in parsed.positive_terms[:12]:
        cleaned = re.sub(r"[^a-zA-Z0-9_\s+-]", "", term).strip()
        if not cleaned:
            continue
        if " " in cleaned:
            safe_clauses.append(f'"{cleaned}"')
        else:
            safe_clauses.append(f"{cleaned}*")
    return " AND ".join(safe_clauses)
