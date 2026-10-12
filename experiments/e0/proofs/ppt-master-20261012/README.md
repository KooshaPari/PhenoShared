# Native PowerPoint layout demonstration

This is a fictional work sample, not previous client work. It demonstrates a small reusable native PowerPoint layout system. It is not a complete response to the buyer's specification, which still requires confirmation.

## Contents

- `native-master-demonstration.pptx`: three example slides using a custom master and three named layouts.
- `reuse-verification.json`: independent layout reuse check after exporting and importing the PPTX.

The custom layouts are **Demo 01 Title**, **Demo 02 Title and body**, and **Demo 03 Two columns**. The file also retains Artifact Tool's six standard layouts and default master. There are two masters and nine layouts in total. All example text remains editable. The custom master supplies the white background. The layouts supply native title, subtitle and body placeholders with navy text, consistent typography and placement.

## Evidence and limitations

The package contains native `p:sldMaster`, `p:sldLayout`, and `p:ph` records. Example slides link to the named custom layouts, which link to the custom master. The custom layouts contain 2, 2 and 3 native placeholders respectively. A new slide created after importing the final PPTX reused the two-column layout and all three placeholder slots without copying an example slide. Exporting that reuse check succeeded.

The finalizer passed package integrity, heading-fit, font-policy and Artifact Tool import checks. All three final slides were rendered after reimport and visually inspected for clipping, overlap and readability.

The font is Bitstream Charter, selected from the bundled runtime's actual inventory. A client deployment may require another installed font or a font substitution check. PowerPoint's desktop application was not available for a New Slide / Reset user-interface test. The evidence establishes native file structure and Artifact Tool round-trip reuse, not a claim of tested behavior in every Office version.

This is a PPTX with reusable layouts, not a `.potx` template file. No customer job, payment or accuracy claim accompanies this sample.
