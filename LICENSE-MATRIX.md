# License matrix

This matrix records the licensing constraints that shaped the actuator design.
It is a build-plan input, not legal advice. Exact identifiers that could not be
confirmed from local evidence are marked `UNVERIFIED`.

| Component | Stated license | Verification | Commercial-use note | Upstream |
| :--- | :--- | :--- | :--- | :--- |
| Komorebi | PolyForm Strict, non-commercial | UNVERIFIED exact PolyForm variant; non-commercial restriction taken from the build plan | Not for commercial use. Do not vendor or depend on it in a commercial build without a separate licence. | https://github.com/LGUG2Z/komorebi |
| FancyWM | UNVERIFIED | UNVERIFIED | Treat as unavailable for redistribution until the upstream licence is confirmed. | https://fancywm.com/ |
| GlazeWM | GPL-3.0 | Stated in build plan; source URL recorded | Usable as an event source; respect GPL-3.0 if distributing derivatives. Never the geometry authority. | https://github.com/glzr-io/glazewm |
| Whim | MIT | Stated in build plan; source URL recorded | Commercial use permitted with attribution. Candidate Windows event-source integration. | https://github.com/dalyIsaac/Whim |
| Rift | Apache-2.0 | Stated in build plan; source URL recorded | Commercial use permitted with attribution and NOTICE. macOS event source only. | https://github.com/jamesbvaughan/rift |
| OmniWM | GPL-2.0 | Stated in build plan; source URL recorded | Optional macOS adapter; respect GPL-2.0 on distribution. | https://github.com/omnistack/omnivm |
| KWin script | GPL (version UNVERIFIED) | UNVERIFIED exact version | Treat as GPL-licensed; confirm version before redistribution. The script uses an in-process fast path, not a D-Bus dependency. | https://invent.kde.org/plasma/kwin |

## Policy applied in this repository

* No Komorebi, FancyWM, GlazeWM, Rift, OmniWM, or KWin source is copied into
  this crate. The Rust code only defines neutral traits and data types.
* Window managers are event sources. Geometry is applied by native OS APIs
  (Win32 `SetWindowPos` on Windows, Accessibility API on macOS), so the brain
  does not inherit a WM's layout licence or layout authority.
* Before vendoring any adapter, confirm the upstream licence at the source URL
  and replace the `UNVERIFIED` markers above.
