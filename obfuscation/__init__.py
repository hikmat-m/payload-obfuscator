"""Command-injection obfuscation library.

Exposes the technique catalogue and the transformation engine.
"""
from .techniques import (
    CATEGORIES,
    OBFUSCATION_TECHNIQUES,
    get_all_technique_ids,
    get_all_techniques,
    get_platforms,
    get_stats,
    get_tags,
    get_technique,
    get_techniques_by_category,
    search_techniques,
)
from .engine import (
    apply_transform,
    available_technique_ids,
    final_payload,
    generate_obfuscated_commands,
    has_transform,
)

__all__ = [
    "CATEGORIES",
    "OBFUSCATION_TECHNIQUES",
    "get_all_techniques",
    "get_all_technique_ids",
    "get_techniques_by_category",
    "get_technique",
    "search_techniques",
    "get_platforms",
    "get_tags",
    "get_stats",
    "generate_obfuscated_commands",
    "apply_transform",
    "available_technique_ids",
    "has_transform",
    "final_payload",
]
