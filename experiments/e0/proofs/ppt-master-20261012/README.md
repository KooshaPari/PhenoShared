# Catalog in focus

Six-slide fictional operating review and native PowerPoint master demonstration. Freshly built sample, not previous client work. Editorial is a working direction chosen to continue the task; the user liked the concept starting points but has not selected or accepted this deck.

## Design sequence and provenance

1. AI raster dream concepts established possible art directions.
2. External visual references informed the working direction: [Hubs pitch deck](https://www.behance.net/gallery/237204911/Pitch-Deck-Presentation-Template) for oversized black/white/orange typography and asymmetric composition; [Moscovita Studio pitch deck](https://www.behance.net/gallery/122255733/Studio-Pitch-Deck) for generous space, small metadata and page numbering. These supply design principles only. No licensed artwork or template files were copied.
3. `wireframe.webp` and the wireframe builder output were rendered and reviewed before final drafting.
4. Native editable text, placeholders, chart and table implement the structural plan. `assets/cover-art.jpg` is separately generated raster decorative imagery, converted from the original PNG to JPEG at quality 88 without changing its composition. It depicts a fictional still life, not real products or a client event.
5. Every final slide was rendered and visually inspected. All six layouts passed fresh-slide creation after final PPTX reimport.

## Layouts

Cover, section opener, summary, chart, exception table, proposed pilot. One custom master with six custom layouts and native placeholders. Slide 4 contains an editable column chart with a materialized literal-data workbook. Slide 5 contains an editable table. Backgrounds and decorative picture are intentionally distinct from editable evidence.

## Fictional data

Four batches of 200 records give 800 reviewed. Exceptions 36 + 30 + 24 + 18 = 108. Passing 164 + 170 + 176 + 182 = 692. Passing rate 692 / 800 = 86.5%. Exceptions decline (36 - 18) / 36 = 50%. Missing sources, specification mismatches and duplicates are mutually exclusive. The 400-record next pilot is proposed, not observed.

## Reproduce

Use the installed Codex primary runtime, ArtifactTool and Presentations skill helpers. No python-pptx. Preserve `assets/cover-art.jpg` exactly. Fonts: Nimbus Sans and Nimbus Sans Narrow. Set `EDITORIAL_WORKSPACE` to this project's absolute root. Run the builder with `wireframe` before `final`.

```sh
mkdir -p build output
ln -s "$CODEX_PRIMARY_RUNTIME_NODE_MODULES" build/node_modules
export EDITORIAL_WORKSPACE="$PWD"
"$CODEX_PRIMARY_RUNTIME_NODE" build/build.mjs wireframe
"$CODEX_PRIMARY_RUNTIME_NODE" build/build.mjs final
```

The finalizer refuses to overwrite an existing final file. Use a clean output directory or new final filename for a rebuild. Runtime, fonts and skill paths are prerequisites. Native object structure is reproducible from source plus saved image bytes. Image-generation prompts alone do not guarantee identical pixels, nor is byte-for-byte PPTX output guaranteed across runtime versions.

## Verification limits

The exported PPTX reimported, rendered, and accepted six newly inserted slides using all six custom layouts with native placeholder creation. Finalizer checks passed for slide count, native chart/table, workbook data, package integrity and fonts. This does not prove desktop PowerPoint New Slide or Reset behavior. Desktop PowerPoint was not opened. This is a PPTX demonstration, not a POTX template. Font availability on another computer remains a recipient dependency. User acceptance pending. No buyer attachment or submission occurred.
