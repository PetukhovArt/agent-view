# Compare a design reference

For each supplied label, screenshot command and expected image path, return one result.

1. Capture the requested state. Record the path printed by the command. If capture fails,
   mark the row `skipped` with the error. If the reference is absent or unreadable,
   use `skipped (expected_missing)`.
2. View both images. Without image input, return `requires_visual_review` and both paths.
3. Compare content, alignment, spacing, size, color, typography, borders, shadows and icons.
   Ignore anti-aliasing noise. Describe the visible difference in one sentence.
4. Assign the most severe applicable rating.

| Rating | Criterion | Verdict |
|---|---|---|
| `major_mismatch` | Missing or wrong component, wrong copy, broken layout, wrong color family or another substantial deviation | `fail` |
| `minor_mismatch` | Small decoration change, slight shade difference or spacing drift under 10 px | `fail` |
| `match` | No visible deviation beyond rendering noise | `pass` |
