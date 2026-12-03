# Third-party notices

Error Bars ships the following third-party software and fonts in its built site.

| Component | Version | Licence | Where it is used |
|---|---|---|---|
| react, react-dom | 19.3.1 | MIT, Copyright (c) Meta Platforms, Inc. and affiliates | The user interface |
| Space Grotesk, via @fontsource/space-grotesk | 5.3.0 | SIL Open Font License 1.1, Copyright the Space Grotesk Project Authors | Headlines and the result numbers |
| DM Sans, via @fontsource/dm-sans | 5.3.0 | SIL Open Font License 1.1, Copyright the DM Sans Project Authors | Body text and maths |
| JetBrains Mono, via @fontsource/jetbrains-mono | 5.3.0 | SIL Open Font License 1.1, Copyright the JetBrains Mono Project Authors | Typed formulas and measurement values |

The fonts are self-hosted from the npm packages above; no font or script is loaded from a third-party server.
The full licence texts are in each package under `node_modules/` after `pnpm install`, and at https://openfontlicense.org for the fonts.

No React Bits component is used.
No maths typesetting library is used: formulas are typeset by `src/ui/MathView.tsx` in this repository.

The worked examples in `src/samples/examples.ts` quote numbers from three university lab handouts, cited there and in the README.
Only the numbers and a one-line description of each example are used; no text or figure from the handouts is copied.

Development tools (installed from npm, not shipped in the site) are listed with their licences in the README.
