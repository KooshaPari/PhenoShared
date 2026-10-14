# Catalog in focus: extended demonstration

Twelve-slide fictional operating review in an editorial working direction. It demonstrates reusable custom PowerPoint layouts and native data objects. This is new sample work, not previous client work. It does not use a buyer's deck or assets.

## Design and provenance

The direction began with an AI-generated raster concept and external examples, then the [storyboard](storyboard.md) and rendered wireframe in `output/storyboard.webp` before drafting. External references consulted for broad presentation design conventions were [Pitch's design template gallery](https://pitch.com/templates/collections/Design) and [Studio Pitch Deck](https://www.behance.net/gallery/122255733/Studio-Pitch-Deck). The editorial typography and black/cream/orange direction were interpreted from the AI concept, with asymmetric composition and small metadata carried into editable layouts. No template file, type, or imagery was copied from either reference.

The cover still life is AI-generated decorative artwork in `../assets/cover-art.jpg`, converted from a generated PNG. It depicts invented objects and is not evidence of a real catalog. All slide text and data are fictional. The sample includes 12 custom layouts under the catalog master; the exported PPTX also retains a default master and default layouts. The chart objects on slides 5 and 6 and table on slide 7 are editable. Cover art is a separate raster object, not an editable illustration.

## Data and limits

Four batches contain 200 records each. Exceptions 36 + 30 + 24 + 18 = 108. Passing 164 + 170 + 176 + 182 = 692. Passing rate 692 / 800 = 86.5%. Category totals are 54 missing sources, 36 specification mismatches and 18 duplicates. Each category is exclusive; the table reconciles each batch. The 400-record pilot and decision gates are proposals, not observed results. Record NS-0427 is invented.

The final PPTX was reimported, all 12 slides rendered for visual inspection, native chart workbooks materialized, and a new slide instantiated from each of the 12 custom layouts. The finalizer passed package, layout, font, chart, table and slide-count checks. Desktop PowerPoint New Slide/Reset behavior has not been tested. The file is PPTX, not POTX. Nimbus Sans/Nimbus Sans Narrow availability and native PowerPoint display on a recipient computer remain to be checked. Do not attach this to a buyer application until the user accepts the work.

## Reproduce

Use the Codex primary runtime and bundled Artifact Tool plus Presentations skill. The builder imports `../assets/cover-art.jpg` unchanged; save that alongside this directory. Run the wireframe before the final deck. The finalizer does not overwrite an existing final filename or receipt; choose a new suffix for a new revision.

```sh
ln -s "$CODEX_PRIMARY_RUNTIME_NODE_MODULES" build/node_modules
"$CODEX_PRIMARY_RUNTIME_NODE" build/build.mjs wireframe
"$CODEX_PRIMARY_RUNTIME_NODE" build/build.mjs final
```

No python-pptx or image drawing code is used. The native structure is reproducible from the builder and saved JPEG, though PPTX bytes can differ across runtime versions. Regenerating the AI artwork from a prompt alone would not reproduce its pixels.
