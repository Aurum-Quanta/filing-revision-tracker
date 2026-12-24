import re
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent.parent
SOURCE_SPECIFIC_TERMS = re.compile(
    r"\b(sec|edgar|xbrl|gaap|cik|adsh|coreg\w*|segments|tag|qtrs|uom|10-[kq]|"
    r"companies house|psycopg|postgres\w*)\b",
    re.IGNORECASE,
)


def test_engine_code_names_no_source():
    engine_files = [
        path for path in ENGINE_DIR.rglob("*.py") if "tests" not in path.parts
    ]
    assert engine_files

    for path in engine_files:
        found = SOURCE_SPECIFIC_TERMS.findall(path.read_text())
        assert not found, f"{path.name} names a source: {sorted(set(found))}"
