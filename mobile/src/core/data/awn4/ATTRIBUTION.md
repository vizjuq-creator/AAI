# Arabic WordNet 4.1.0 — attribution, licence, and data notes

## Source and citation

This application bundles a transformed, locally indexed copy of **Arabic WordNet 4.1.0** (upstream release tag `v4.1.0`, commit `3d244b30a0e4a8807bc7509cac32342ad5a4e86d`), by Salah Abdo. The exact upstream file is `awn4.xml.gz`; its Git blob SHA-1 is `4664090b4737c7d48c0445990572b200252c40ae` and its SHA-256 is `bd24bee99026ecc773cf51f3dc58979d8424092a49dc80f90b938fb44d32a085`.

- Release and data: <https://github.com/Salah-Sal/arabic-wordnet-v4/releases/tag/v4.1.0>
- Source asset: <https://github.com/Salah-Sal/arabic-wordnet-v4/releases/download/v4.1.0/awn4.xml.gz>
- DOI cited by the current upstream v4.1.0 citation metadata: <https://doi.org/10.5281/zenodo.18872077>
- Citation: Abdo, S. (2026). *Arabic WordNet 4.0 (v4.1.0)* [Data set]. Zenodo. https://doi.org/10.5281/zenodo.18872077
- The verbatim `UPSTREAM_NOTICE.txt` from the pinned tag still contains DOI `10.5281/zenodo.18759165`; we retain that notice unchanged and use the current v4.1.0 citation above in the manifest and interface.

## Licences and required upstream credit

The upstream Arabic WordNet release identifies its data as **Creative Commons Attribution 4.0 International (CC BY 4.0)**: <https://creativecommons.org/licenses/by/4.0/>. Copyright notice: Copyright (c) 2026 Salah Abdo. The upstream licence asks users to credit Arabic WordNet (Salah Abdo), Open English WordNet, and Princeton WordNet; those attributions are retained here.

Arabic WordNet is derived from:

- **Open English WordNet 2024**, Copyright (c) 2019–present, The Open English WordNet Team; licensed CC BY 4.0. The pinned source is tag `2024-edition`, commit `3c511bbd021c9d11093918f062b956245820eb19`; project: <https://en-word.net/>. Its versioned licence notice is at <https://github.com/globalwordnet/english-wordnet/blob/2024-edition/LICENSE.md>.
- **Princeton WordNet 3.0**, Copyright 2006 by Princeton University. Its upstream licence terms are reproduced in [`LICENSES/PRINCETON_WORDNET_3.0.txt`](LICENSES/PRINCETON_WORDNET_3.0.txt); project: <https://wordnet.princeton.edu/>.

## Translation and quality disclosure

The upstream project describes the Arabic translations as AI-assisted: Google Gemini 3 Pro Preview for 109,901 initial synsets, and Anthropic Claude for 10,729 additional synsets. The upstream release does not establish independent Arabic editorial review of every gloss. This app therefore presents a matching definition as a **candidate witness**, not as a verified or authoritative interpretation. Homographs can have many candidate senses; the app does not infer the intended sense from context or rank one sense as correct.

## Changes made in this application

The upstream WN-LMF 1.4 XML was transformed with [`tools/build_awn4_lexicon.py`](../../../../../tools/build_awn4_lexicon.py) into locally searchable JSON shards. Arabic lemma labels, all Arabic definition strings, and all typed synset relations were retained. To keep the bundle smaller, the search index excludes 77 entries without Arabic-script lemmas, and at most three source examples per synset are retained (1,118 examples beyond that limit are omitted). Six synsets without Arabic-script lemmas remain in the relation data so graph targets are not lost. For lookup only, tashkeel and tatweel are removed and selected alef/hamza-seat spellings are folded; the original lemma and gloss text shown to the reader is not rewritten by that lookup normalization.

The exact upstream version, source checksums, transformation notes, and generated counts are recorded in [`manifest.json`](manifest.json). No translations or dictionary definitions were authored by this application.
