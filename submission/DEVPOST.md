# Error Bars - Devpost text

Track: Mathematics and Physics.

## Title

Error Bars

## Tagline

Type your lab formula and measurements: see every uncertainty term written out, and a simulation that tells you when the textbook shortcut fails.

## The story

Maya is a scenario, not a real student.
She is in her first year of physics, and every week her lab report comes back with the same note: uncertainty not propagated, too many significant figures.
The obvious fix is to copy the rule from the handout into a calculator.
It fails quietly: she drops the factor of 2 that T² puts on the period's term and hands in 9.765591 ± 0.1420.
With Error Bars she types g = 4 pi^2 L / T^2 and her two measurements.
She sees ∂g/∂L and ∂g/∂T written out with their numbers, the period giving 79% of the variance, and 9.77 ± 0.22 m/s², the answer printed in Bucknell's handout for the same data.
The week she times a single swing by hand, the page shows 10 ± 3 by derivatives next to 11 ± 4 by simulation and says the two disagree, with the reasons.
The limit: it assumes independent, normally distributed inputs and does not check units.
She times twenty swings instead.

## Description: the problem, the solution, the impact

**Problem.**
First-year physics labs ask students to propagate uncertainties with partial derivatives and to round the result to one or two significant figures.
Students lose marks on the arithmetic (a missing factor, a squared quantity treated as two independent ones) and on the rounding, and nobody tells them when the method itself stops being valid.

**Solution.**
A web page where the student types the formula as they would write it and their measurements with uncertainties.
It shows two answers side by side: the derivative method, with each term written out, and a seeded Monte Carlo simulation of the same calculation in the browser.
A stated rule compares them and fires a visible warning when the formula curves too much over the range of the uncertainties.

**Impact.**
The student gets a correct, correctly rounded result and the working to copy into the report, and learns when the linear method is safe.
It needs no install, no account and no server, so it works on a school laptop or a phone in the lab.

## What it does

- Parses formulas as typed: `4 pi^2 L / T^2`, `4π²L/T²`, implicit multiplication, scientific notation, trigonometric, exponential, logarithmic and root functions, Greek names; errors point at the character.
- Computes each partial derivative at the measured values by forward-mode automatic differentiation, and shows it symbolically (∂g/∂T = −8π²L/T³) when the simplified expression evaluates to the same number.
- Adds the terms in quadrature and shows each term's share of the variance.
- Simulates 10,000, 100,000 or 1,000,000 experiments with normal inputs, seeded and reproducible, with the seed and draw count on screen.
- Compares the two by a rule of five checks, explained on the page in plain words: spread, centre, skewness, stability between halves of the draws, and draws that give no number.
- Rounds to one or two significant figures (automatic, or always 1, or always 2), shows unrounded numbers on request, and copies the full working as text.
- Bundles three sample-data examples (labelled as sample) and five worked examples from three university lab handouts (labelled with their source and published answer).

## Technical implementation

- React 19, TypeScript and Vite; a static site on GitHub Pages.
- Everything numeric is written in this repository with no runtime dependency: parser, dual-number differentiation, symbolic differentiation and simplifier, propagation, xoshiro128** random numbers with Box-Muller normals, statistics, the comparison rule and rounding.
- Formulas are typeset by a small component in this repository (stacked fractions, exponents, radicals), so no maths library is downloaded.
- No AI model is involved anywhere in the product.

## Against the judging criteria

Every figure below can be re-run with the command named.

- **Innovation and Creativity (25%).**
  Uncertainty calculators usually give one number.
  Error Bars puts the method students are taught next to a simulation of the same experiment and says, by a stated rule, when the taught method is not safe; the bundled hand-timed pendulum and the projectile at 45° both trigger it, the 20-swing pendulum does not.
- **Technical Implementation and scientific accuracy (25%).**
  Five published worked answers from Bucknell (PHYS 211 Appendix A), UBC Okanagan (PHYS 231 Appendix V) and the University of Rochester (Physics Labs tutorial) are reproduced in `tests/propagate.test.ts` and `tests/rounding.test.ts`, for example g = 9.77 ± 0.22 m/s² for Bucknell's pendulum and (10 ± 1)² = 100 ± 20.
  Property tests check that linear formulas give exactly √Σ(aᵢσᵢ)², that sums add in quadrature, that scaling an input scales its term, and that the shown symbolic derivative equals the computed one on random formulas.
- **Real-World Impact (20%).**
  It is built around the lab write-up that first-year students do every week, works offline once loaded, and produces text that goes straight into the report.
- **Functionality and Execution, testing and reliability (20%).**
  `pnpm test` runs 80 tests in 9 files; `pnpm smoke` runs 30 checks on the production build in Chromium at 1440 and 390 pixels wide.
  The rule's limits are tested against the simulation's own noise: on an exactly linear formula, 200 seeds at 10,000 draws stay under 1/2.5 of every limit (`tests/compare.test.ts`).
  `tests/claims.test.tsx` recomputes every number the landing page states.
  GitHub Actions runs lint, type-check, tests, build and the smoke test on every push.
- **Presentation and Documentation (10%).**
  The README explains each step, the rule, the sources with URLs and the reading date, the limits and how to run everything.

## Demonstration

- Live site: https://bananatruck.github.io/error-bars/
- Screenshots (attached to the Devpost entry): the live hero, the Bucknell example matching the handout, the working term by term, the warning on the hand-timed pendulum with its histogram, the test run, and the limits.
- Demo video (2 minutes 23 seconds, narrated, captioned): https://youtu.be/n2qRctsvb80
  Maya is made up; everything else on screen was recorded on the live site or run from the repository.

## Challenges we ran into

- Showing derivatives a student recognises.
  A raw quotient rule gives a page of brackets, so a small simplifier collects powers and coefficients.
  Because a simplifier can be wrong, the numbers come from dual numbers instead, and a symbolic form is shown only when it evaluates to the same value.
- Choosing a warning rule that does not cry wolf.
  The limits were set above the simulation's measured noise, and a test re-measures that noise over 200 seeds.
- 1/T² with a large uncertainty in T has, in theory, no finite variance under a normal input, so the simulated spread can jump between seeds.
  The rule now compares the two halves of the draws and tells the student to quote the central 68% range instead.

## Accomplishments that we're proud of

- Bucknell's printed answer, 9.77 ± 0.22, reproduced to the digit.
- The Rochester tutorial's warning case, (10 ± 1)², gets 100 ± 20 whether it is typed as A² or A × A.

## What we learned

The derivative method fails in ordinary lab situations, not only in contrived ones: a single swing timed by hand, or a launch angle near 45°, is enough.

## What's next

- Correlated inputs, with a covariance entry and tests.
- Uniform and triangular input distributions for instrument resolution.
- Unit checking, done properly with dimensional analysis and its own tests.

## Limits

- Inputs are independent; correlated inputs are not supported.
- The simulation draws from normal distributions only.
- First-order propagation only; the simulation is the check.
- Units are labels and are not checked.
- Angles are in radians.
- The pendulum and projectile data are sample data written for this project.

## Acknowledgments: external resources, pre-existing code, APIs and AI tools

- **Worked examples:** Bucknell University PHYS 211 Appendix A (https://eg.bucknell.edu/~phys211/fa2024/handouts/lab/AppA_fa2024.pdf), UBC Okanagan PHYS 231 Appendix V (https://cmps-people.ok.ubc.ca/jbobowsk/phys231/Manual/Error%20Prop.pdf), University of Rochester Statistics & Error Propagation Tutorial (https://www.pas.rochester.edu/~dsowinsk/physlabs/assets/docs/SEtutorial.pdf), read on 2026-12-02. Only their numbers are used.
- **Pre-existing code:** none; the first commit is from 2026-12-02, inside the submission period.
- **Open-source libraries:** React and React DOM (MIT) at runtime; fonts Space Grotesk, DM Sans and JetBrains Mono (SIL Open Font License), self-hosted. Development tools: Vite, Vitest, TypeScript, ESLint, Testing Library, jsdom, fast-check and playwright-core (MIT or Apache-2.0). Full list with versions in the README.
- **Algorithms from the literature:** xoshiro128** and splitmix32 (Blackman and Vigna), the Box-Muller transform.
- **APIs:** none.
- **AI tools:** the code and documentation were written by AI coding agents directed by the author. The demo video's narration is a synthetic voice made with ElevenLabs text to speech. The product itself uses no AI model.

## Built with

typescript, react, vite, vitest, fast-check, playwright, github-actions, github-pages

## Try it out

- Live: https://bananatruck.github.io/error-bars/
- Code: https://github.com/bananatruck/error-bars
