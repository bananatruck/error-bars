# Error Bars

Uncertainty propagation for first-year physics labs, with the working shown and a check that says when the shortcut fails.
You type a formula and your measurements with their uncertainties.
Error Bars writes out every partial-derivative term, adds them in quadrature, rounds the result to one or two significant figures, and runs a seeded Monte Carlo simulation of the same calculation in your browser.
The two answers sit side by side, and a stated rule says when they disagree because the formula is not close enough to a straight line over your uncertainties.

Live site: https://bananatruck.github.io/error-bars/

![The top of the site: a slider for how well one swing was timed, two error bars for g that do not match, and the reasons the two answers disagree](docs/landing.png)

Built for [STEM For Tomorrow](https://stem-for-tomorrow.devpost.com/), track Mathematics and Physics.

## Who it is for

A first-year physics student writing up a lab, for example the pendulum, where g = 4π²L/T².
The usual handout teaches the derivative method.
Students lose marks for dropping a factor (the 2 that T² puts on the period's term), for treating a squared quantity as two independent ones, and for quoting 9.765591 ± 0.2228572.
Error Bars does the arithmetic the handout asks for, shows it in a form that can be copied into the report, and adds a check that the handout usually leaves out.

## Try it in one minute

1. Open the live site.
   The top of the page runs the real calculator on a sample pendulum timed by hand, where the two answers disagree.
   Drag the slider towards a better-timed swing and they come to agree.
2. Press **Open the calculator** and pick **Bucknell Appendix A: pendulum**.
   Set **Significant figures** to **Always 2**: the result is g = 9.77 ± 0.22 m/s², the answer printed in Bucknell's handout.
3. Pick **Pendulum, one swing timed by hand**.
   The derivative method gives 10 ± 3 m/s², the simulation 11 ± 4 m/s², and the page lists the checks that failed.

## What is real and what is sample

- Every number on the page is computed in the browser by the code in `src/core/`.
  There is no server, no account and no AI model anywhere in the product.
- Examples marked **Sample data, made up for this app** use measurements written for this project; no real student's data is used.
- Examples marked **Worked example from a lab handout** use the numbers from a published worked example, with a link to the handout and its own answer shown next to ours.

## How it works

| Step | What happens | Code |
|---|---|---|
| Parse | A recursive-descent parser reads what a student types: `4 pi^2 L / T^2`, `4π²L/T²`, `T**-2`, implicit multiplication, scientific notation, Greek names. Errors point at a character position. `log` is refused as ambiguous (write `ln` or `log10`). | `src/core/parse.ts` |
| Differentiate | Forward-mode automatic differentiation (dual numbers) gives each ∂f/∂x at the measured values. These are the numbers used. | `src/core/evaluate.ts` |
| Show the derivative | Symbolic differentiation plus a small simplifier writes each derivative the way a student would (∂g/∂T = −8π²L/T³). It is shown only when it evaluates to the dual-number value at the measured point. | `src/core/symbolic.ts` |
| Propagate | σ_f² = Σ (∂f/∂xᵢ · σᵢ)², each term kept with its share of the variance. | `src/core/propagate.ts` |
| Simulate | Each input is drawn from a normal distribution (xoshiro128** seeded through splitmix32, Box-Muller), the formula is evaluated for every draw, and the mean, standard deviation, skewness, median and central 68% range are reported. 10,000, 100,000 (default) or 1,000,000 draws; the seed is shown and editable. | `src/core/montecarlo.ts` |
| Compare | The rule below decides agree or disagree. | `src/core/compare.ts` |
| Round | The uncertainty to one or two significant figures, the value to the same decimal place; scientific notation with one shared power of ten for very large or small numbers. | `src/core/rounding.ts` |

### The disagreement rule

The two answers disagree when any of these holds, at 10,000 draws or more:

1. the simulated standard deviation differs from the derivative estimate by more than 10%;
2. the simulated mean is more than 0.25 of the derivative uncertainty away from the formula's value at the measured inputs;
3. the absolute sample skewness of the simulated results is above 0.5;
4. the standard deviations of the first and second halves of the draws differ by more than 10% (a sign of a few extreme draws);
5. any draw gives no number (a division by zero or the square root of a negative, for example).

The limits sit well above the simulation's own noise.
`tests/compare.test.ts` runs an exactly linear formula with 200 seeds at 10,000 draws and requires the worst case of each check to stay under 1/2.5 of its limit.
Each bundled example's verdict is checked with five seeds.

### Rounding

- **Automatic** (default): two significant figures when the uncertainty starts with the digit 1, otherwise one.
- **Always 1** or **Always 2** on request.
- **Show unrounded numbers** shows seven significant figures.

## Accuracy: tested against published worked examples

The worked examples were read on 2026-12-02 from these handouts:

| Source | Worked example | Published answer | Test |
|---|---|---|---|
| Bucknell University, PHYS 211 lab handouts, Appendix A, fall 2024: https://eg.bucknell.edu/~phys211/fa2024/handouts/lab/AppA_fa2024.pdf | Pendulum, L = 0.96 ± 0.01 m, T = 1.97 ± 0.02 s | g = 9.77 m/s², Δg = 0.22 m/s² (contributions 0.10 from L and 0.20 from T) | `tests/propagate.test.ts` |
| UBC Okanagan, PHYS 231 lab manual, Appendix V: Uncertainties and Error Propagation: https://cmps-people.ok.ubc.ca/jbobowsk/phys231/Manual/Error%20Prop.pdf | Falling object, g = 2y/t², y = 5.32 ± 0.02 cm, t = 0.103 ± 0.001 s | Δg = 19.8 cm/s², g = 10.0 ± 0.2 m/s²; also the rounding example 9.98328 ± 0.067695 reported as 9.98 ± 0.07 | `tests/propagate.test.ts`, `tests/rounding.test.ts` |
| University of Rochester, Physics Labs, Statistics & Error Propagation Tutorial: https://www.pas.rochester.edu/~dsowinsk/physlabs/assets/docs/SEtutorial.pdf | (10 ± 1)², 100 ± 3 plus 6 ± 4, 100 ± 0.3 times 6 ± 0.4, rounding examples | 100 ± 20 (not 100 ± 14), 106 ± 5, 600 ± 40, 9.82 ± 0.02 | `tests/propagate.test.ts`, `tests/rounding.test.ts` |

The UBC and Rochester PDFs were downloaded and read in full.
The Bucknell PDF was read through a web fetch on the same day; a direct download of the same address returned HTTP 404 at that time, so its numbers were also recomputed by hand (4π² × 0.96 / 1.97² = 9.7656).
Bucknell and UBC also describe a finite-difference variant (vary one input by its uncertainty); Error Bars uses derivatives, and the results agree to the digits the handouts print.

Property tests (fast-check) cover:

- a linear formula gives exactly √Σ(aᵢσᵢ)²;
- independent uncertainties of a sum add in quadrature;
- scaling one input's uncertainty by k scales its term by k and leaves the others alone;
- scaling the formula by a constant scales the uncertainty by its absolute value;
- relative uncertainties of a product of powers add in quadrature weighted by the powers;
- the simplifier never changes an expression's value, and the simplified symbolic derivative equals the dual-number derivative on random formulas;
- the dual-number derivative matches a central finite difference.

`tests/claims.test.tsx` recomputes every number the page states.

The maths was also compared once, on 2026-12-29, with code that shares nothing with this project: eight formulas (powers, trigonometry, exponentials, logarithms, x^y, a lens equation) against 40-digit derivatives from mpmath and 4,000,000 NumPy draws.
Values and uncertainties matched to about 2 parts in 10^16, simulated standard deviations to within 0.1%, and the ends of the central 68% range to within 0.3% of a standard deviation.

## Run it

Needs Node.js 22.18 or later and pnpm 10.

```sh
pnpm install
pnpm dev                                     # http://localhost:5173/error-bars/
pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm smoke   # the same checks as CI
```

`pnpm smoke` drives the production build in Chromium at 1440, 390 and 360 pixels wide (43 checks): the sample label and the slider in the hero, the Bucknell answer in the calculator with automatic and two-figure rounding, the warning on the hand-timed pendulum, a formula error, unrounded numbers, visible keyboard focus, no horizontal scrolling and no page errors.
It also holds the site to its privacy page: no other host is contacted, no cookie or browser storage is left, and the calculator works with the network off once the page has loaded.
Set `CHROMIUM_PATH` if Chromium is not found.

Measured on 2026-12-29 with `pnpm build`: JavaScript 267.98 kB (83.92 kB gzip), CSS 29.23 kB (11.68 kB gzip).
The three Latin font files the page uses total 99,008 bytes of WOFF2 (`du -cb dist/assets/*latin-wght*.woff2`).
No maths typesetting library is shipped.

## Design

The look comes from the lab notebook: white pages, the pale blue-green of graph paper, and two inks.
Teal is always the derivative answer and crimson is always the simulated one, in the plot, the headings and the histogram.
Headings and maths are set in STIX Two Text, a typeface made for scientific papers, and the rest in Albert Sans.
The only motion is the histogram filling in when a result changes, and it is off under `prefers-reduced-motion`.

## Privacy

What you type stays in the page.
The site sets no cookies, stores nothing and has no analytics; its [privacy page](https://bananatruck.github.io/error-bars/privacy/) says so.

## Limits

- **Independent inputs only.** Correlated inputs are not supported, in either method.
- **Normal distributions only** in the simulation. Uniform or triangular input distributions are not offered.
- **First-order propagation.** The derivative method is the linear one the handouts teach; there is no second-order correction. The simulation and the rule are how the page shows when that matters.
- **Units are labels.** Error Bars does not check, convert or combine units; the unit fields are only printed.
- **Very wide inputs in a denominator.** A normal distribution can reach zero, so for a formula like 1/T² the simulated mean and spread may not exist in theory. With the bundled examples this shows as a large skewness and the half-to-half check; the page then advises quoting the central 68% range.
- **Rounding ties.** Values exactly halfway between two roundings are rounded as their binary floating-point value lies.
- **Angles are in radians.** Degrees have to be converted in the formula, as the projectile example does with π/180.
- **The bundled pendulum and projectile data are made up** for this project, and the page says so.

## How it was made

Error Bars was built by AI coding agents directed by the author, inside the STEM For Tomorrow submission period (submissions opened 2026-11-29; the first commit is from 2026-12-02).
No code existed before the first commit.

## Third-party software

The built site contains React and React DOM (MIT) and two self-hosted typefaces under the SIL Open Font License; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
No React Bits component is used.

Development tools, installed from npm and not shipped:

| Package | Version | Licence |
|---|---|---|
| vite, @vitejs/plugin-react | 8.4.1, 6.3.1 | MIT |
| vitest | 5.1.2 | MIT |
| typescript | 6.0.3 | Apache-2.0 |
| eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, globals | 10.16.0, 10.0.1, 8.74.0, 7.1.1, 17.15.0 | MIT |
| @testing-library/react, jest-dom, user-event | 16.3.3, 8.0.0, 14.6.14 | MIT |
| jsdom | 31.0.1 | MIT |
| fast-check | 4.11.0 | MIT |
| playwright-core | 1.65.2 | Apache-2.0 |
| @types/node, @types/react, @types/react-dom | 22.20.7, 19.3.3, 19.3.0 | MIT |

## Licence

MIT, see [LICENSE](LICENSE).
