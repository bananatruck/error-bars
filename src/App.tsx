import type { ReactNode } from 'react'
import { HeroDemo } from './ui/HeroDemo.tsx'
import { Workbench } from './ui/Workbench.tsx'
import { FACTS } from './facts.ts'

const REPO = 'https://github.com/bananatruck/error-bars'

function Painted(): ReactNode {
  // An original painted field: soft blurred blobs of periwinkle under a fixed SVG turbulence grain.
  return (
    <svg className="painted" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1200 800">
      <defs>
        <filter id="paint" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.008 0.02" numOctaves="3" seed="7" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="90" />
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.12  0 0 0 0 0.3  0 0 0 0.10 0" />
        </filter>
      </defs>
      <rect width="1200" height="800" fill="#8ea2fb" />
      <g filter="url(#paint)">
        <ellipse cx="220" cy="160" rx="420" ry="220" fill="#5b7cfa" />
        <ellipse cx="980" cy="620" rx="480" ry="260" fill="#6f86f7" />
        <ellipse cx="760" cy="140" rx="300" ry="160" fill="#b9c6ff" />
        <ellipse cx="300" cy="700" rx="360" ry="180" fill="#c9d3ff" />
        <ellipse cx="620" cy="420" rx="260" ry="140" fill="#7d93fa" />
      </g>
      <rect width="1200" height="800" filter="url(#grain)" />
    </svg>
  )
}

export function App(): ReactNode {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <a className="wordmark" href="#top">
          <span className="wordmark-mark" aria-hidden="true">
            ±
          </span>
          Error Bars
        </a>
        <nav className="nav" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#proof">Checked answers</a>
          <a href="#limits">Limits</a>
        </nav>
        <div className="header-actions">
          <a className="link-quiet" href={REPO}>
            Source
          </a>
          <a className="button button-accent button-small" href="#app">
            Open the calculator
          </a>
        </div>
      </header>

      <main id="main">
        <section className="hero" id="top">
          <div className="hero-grid">
            <div className="hero-left">
              <p className="status-pill">Runs in your browser, no account</p>
              <h1 className="display">Hand in error bars you can defend</h1>
            </div>
            <div className="hero-right">
              <p className="lead">
                Type the formula from your lab and your measurements. Error Bars writes out every term of the uncertainty, rounds the answer properly, and checks it against 100,000 simulated experiments.
              </p>
              <p className="lead">When the shortcut your handout teaches stops working, it tells you why.</p>
              <a className="button button-accent" href="#app">
                Try the pendulum sample
              </a>
            </div>
          </div>
          <ul className="tags" aria-label="What it handles">
            <li>Any formula you can type</li>
            <li>Each derivative written out</li>
            <li>Monte Carlo check</li>
            <li>Significant figures done for you</li>
            <li>Copy the working into your report</li>
          </ul>
          <div className="hero-panel">
            <Painted />
            <HeroDemo />
          </div>
        </section>

        <section className="facts" aria-label="Facts you can check">
          {FACTS.map((f) => (
            <div className="fact" key={f.big}>
              <p className="fact-big">{f.big}</p>
              <p className="fact-text">{f.text}</p>
            </div>
          ))}
        </section>

        <section className="section" id="how" aria-labelledby="how-title">
          <h2 className="section-title" id="how-title">
            Two ways to the same answer, compared
          </h2>
          <p className="section-lead">The derivative method is what your lab handout teaches. The simulation does the experiment 100,000 times. When they agree, you can trust the short one.</p>
          <div className="diagram" role="img" aria-label="Your formula and measurements go two ways: derivatives added in quadrature give one answer, 100,000 simulated experiments give another, and a stated rule compares them.">
            <div className="d-node d-start">
              <p className="d-title">Your formula and measurements</p>
              <p className="d-body">g = 4π²L/T², L = 0.962 ± 0.002 m, T = 1.97 ± 0.30 s</p>
            </div>
            <div className="d-split" aria-hidden="true">
              <span />
              <span />
            </div>
            <div className="d-node">
              <p className="d-title">By derivatives</p>
              <p className="d-body">Each ∂g/∂x times its uncertainty, added in quadrature</p>
            </div>
            <div className="d-node">
              <p className="d-title">By simulation</p>
              <p className="d-body">Draw every input 100,000 times from a normal distribution, run the formula each time</p>
            </div>
            <div className="d-join" aria-hidden="true">
              <span />
              <span />
            </div>
            <div className="d-node d-end">
              <p className="d-title">Compare by a stated rule</p>
              <p className="d-body">Spread, centre, lopsidedness, extreme draws. Agree: report the short answer. Disagree: you see which check failed.</p>
            </div>
          </div>
        </section>

        <section className="section" id="proof" aria-labelledby="proof-title">
          <h2 className="section-title" id="proof-title">
            Checked against the answers in real lab handouts
          </h2>
          <div className="proofs">
            <article className="proof">
              <h3>The Bucknell pendulum, to the digit</h3>
              <p>
                Bucknell's PHYS 211 handout works the pendulum with L = 0.96 ± 0.01 m and T = 1.97 ± 0.02 s and gets g = 9.77 m/s² with Δg = 0.22 m/s². Error Bars gets 9.77 ± 0.22 with two figures, and a test holds it there.
              </p>
            </article>
            <article className="proof">
              <h3>A square counts once</h3>
              <p>
                The Rochester tutorial warns that treating (10 ± 1)² as two independent factors gives 100 ± 14, which is too small. Error Bars differentiates the formula, so A × A and A² both give 100 ± 20.
              </p>
            </article>
            <article className="proof">
              <h3>A warning that fires for a reason</h3>
              <p>
                Time one swing by hand and the derivative method says 10 ± 3 m/s², while the simulation says 11 ± 4. Its spread is 25% wider and lopsided, so the page says these two disagree and names each check that failed.
              </p>
            </article>
          </div>
        </section>

        <section className="section story" aria-labelledby="story-title">
          <h2 className="section-title" id="story-title">
            Maya's pendulum write-up
          </h2>
          <p className="scenario">A scenario, not a real student.</p>
          <div className="story-body">
            <p>Maya is in her first year of physics. Every week the lab report comes back with the same note: uncertainty not propagated, too many significant figures.</p>
            <p>She copies the rule from the handout into a calculator, drops the factor of 2 on the period, and hands in 9.765591 ± 0.1420.</p>
            <p>With Error Bars she types g = 4 pi^2 L / T^2 and her two measurements. She sees ∂g/∂L and ∂g/∂T written out with their numbers, the period giving 79% of the variance, and g = 9.77 ± 0.22 m/s² with two figures, as her handout prints it.</p>
            <p>The week she times a single swing, the page tells her the two methods disagree, and why. She times twenty swings instead.</p>
          </div>
        </section>

        <section className="section" id="limits" aria-labelledby="limits-title">
          <h2 className="section-title" id="limits-title">
            What it does not do
          </h2>
          <ul className="limits">
            <li>Inputs are treated as independent. Correlated inputs are not supported.</li>
            <li>The simulation draws from normal distributions only. A uniform or other distribution is not offered.</li>
            <li>Units are labels. Error Bars never checks or converts them.</li>
            <li>It does not decide how big your measurement uncertainties are. That part of the lab is still yours.</li>
            <li>No AI model is involved anywhere. Every number is arithmetic done in your browser.</li>
          </ul>
        </section>

        <section className="app-section" id="app" aria-labelledby="app-title">
          <h2 className="section-title" id="app-title">
            The calculator
          </h2>
          <p className="section-lead">Pick an example or type your own. Everything is computed in this page as you type.</p>
          <Workbench />
        </section>

        <section className="cta">
          <p className="cta-line">Check your next lab before you hand it in</p>
          <a className="button button-ink" href="#app">
            Open the calculator
          </a>
        </section>
      </main>

      <footer className="footer">
        <p>
          <a href={REPO}>Source code</a> under the MIT licence. Built for STEM For Tomorrow 2026 by AI coding agents directed by the author.
        </p>
        <p>
          Fonts: Space Grotesk, DM Sans and JetBrains Mono (SIL Open Font License), self-hosted. Worked examples cite Bucknell University, UBC Okanagan and the University of Rochester lab handouts; see the README.
        </p>
      </footer>
    </>
  )
}
