# Presentation contract

| Surface | Required behaviour |
| --- | --- |
| Rows and grids | Use logical start and end. Keep source order and vertical order. Mirror the first-launch disclosure arrows, tab order, card corners, side pane and separator. |
| Icons | Mirror only directional glyphs in the [spec table](../spec.md#what-mirrors-and-what-does-not). Keep logos, check marks, pictures and vertical arrows unchanged. Never flip a whole row with a transform. |
| Text and input | Use the app's starting edge unless centred. Give Arabic paragraphs an RTL base even with a Latin opening. Keep English fallback sentences LTR. Allow native font metrics and wrapping. |
| External values | Isolate known LTR handles, links and codes with LRI U+2066 and PDI U+2069. Use FSI U+2068 and PDI for names of unknown direction. Keep the start visible on truncation. |
| Data leaving the UI | Strip Unicode Bidi_Control characters from pasted or typed usernames before validation. Copy original codes and send original playlist names. Never persist display markers. |
| System surfaces | Supply direction-safe alert and reminder sentences. The OS controls button placement and notification chrome. |

## Arabic counts

Apply exact 0, 1 and 2 first. Otherwise use the final two digits for few (03–10) and many (11–99). All remaining integers use other. Format with digits 0–9. Test every count function, including mixed channel and playlist buttons, summaries, time estimates, remaining counts and skipped videos. Keep both agreement placeholders exactly once.
