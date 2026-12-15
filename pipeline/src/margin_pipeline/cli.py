"""Command line: `margin-course build <course-id>`."""

import argparse
import sys
from pathlib import Path

from margin_pipeline.apkg import PackageError
from margin_pipeline.build import BuildError, build_course
from margin_pipeline.config import ConfigError, load_config

PIPELINE_ROOT = Path(__file__).resolve().parents[2]
SCHEMA_RELATIVE = "apps/web/src/lib/courses/course.schema.json"


def main(
    argv: list[str] | None = None,
    *,
    root: Path = PIPELINE_ROOT,
    schema_path: Path | None = None,
) -> int:
    parser = argparse.ArgumentParser(prog="margin-course")
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("build", help="build a course from its deck")
    build.add_argument("course", help="course id (courses/<id>.toml)")
    args = parser.parse_args(argv)

    schema = schema_path or root.parent / SCHEMA_RELATIVE
    try:
        config = load_config(root / "courses" / f"{args.course}.toml", root)
        result = build_course(config, root / "out", schema)
    except FileNotFoundError as error:
        print(f"Error: can't find {error.filename}", file=sys.stderr)
        return 1
    except (ConfigError, PackageError, BuildError, OSError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1

    print(
        f"Built {config.id}: {result.cards} cards, {len(result.left_out)} left out, "
        f"{result.media} media files, {len(result.warnings)} warnings "
        f"→ out/{config.id}/ (see report.txt)"
    )
    return 0
