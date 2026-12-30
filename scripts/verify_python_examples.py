"""Check that Quarto's Python examples match the generated Jupyter cells."""

import json
from html.parser import HTMLParser
from pathlib import Path

from build_colab_notebooks import (
    SOURCE_ROOT,
    clean_code,
    notebook_path_for,
    public_qmd_files,
)

SITE = SOURCE_ROOT / "_site"


class Examples(HTMLParser):
    """Read highlighted Python as text, like the browser runner does."""

    def __init__(self) -> None:
        super().__init__()
        self.blocks: list[str] = []
        self.lines: list[str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        classes = dict(attrs).get("class") or ""
        if tag == "pre" and "python" in classes.split():
            self.lines = []

    def handle_data(self, data: str) -> None:
        if self.lines is not None:
            self.lines.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == "pre" and self.lines is not None:
            self.blocks.append(clean_code("".join(self.lines)))
            self.lines = None


def verify(source: Path) -> int:
    html = (SITE / source.relative_to(SOURCE_ROOT).with_suffix(".html")).read_text()
    parser = Examples()
    parser.feed(html)
    notebook = json.loads((SITE / notebook_path_for(source)).read_text())
    cells = [
        "".join(cell["source"])
        for cell in notebook["cells"]
        if cell["cell_type"] == "code"
    ]
    if cells != parser.blocks:
        mismatch = next(
            (
                i
                for i, (code, block) in enumerate(
                    zip(cells, parser.blocks, strict=False)
                )
                if code != block
            ),
            min(len(cells), len(parser.blocks)),
        )
        raise ValueError(
            f"{source}: Python example {mismatch + 1} differs between HTML and "
            f"notebook ({len(parser.blocks)} blocks, {len(cells)} cells)"
        )
    return len(cells)


if __name__ == "__main__":
    sources = public_qmd_files()
    count = sum(verify(source) for source in sources)
    print(f"Matched {count} Python examples across {len(sources)} notebooks.")
