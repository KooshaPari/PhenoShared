# Codemagic first execution and analyzer repair

Build 1: 6abea5803250e73fa66efdbd; source c26ef5f009d61632a0cb65c7cbdc8e31ff63b5f0. Real Mac mini M2 execution: preparation 39s, checkout 6s, SDK install 1m30s, static preflight passed, generated Flutter project 36s, resolve/analyze step 25s. Total 3m19s, failed. Analyzer reported 40 issues: six fatal warnings and informational lints. Tests and Android compilation not reached.

Commit 46bde8b31ee651b40da5d4b8af9c916f4461e826 removes two unnecessary null assertions in capture.dart and four unused dimension variables in preprocess.dart. Analyzer gate unchanged; --no-fatal-infos remains, warnings remain fatal.

Build 2 submitted and source revision verified:
https://codemagic.io/app/6abea53218ce0d48448b19ba/build/6abeab503250e73fa66eff78
Last observed queued. No APK yet. Provider execution established; application compile gate remains open. Do not confuse static preflight with Flutter analysis or successful compilation.
