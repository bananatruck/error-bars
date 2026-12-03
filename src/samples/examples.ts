// The bundled examples. Two kinds, labelled as such on screen:
//  - sample: lab data made up for this app (no real student's measurements);
//  - worked: a worked example copied from a named university lab handout, with its published answer,
//    which the tests reproduce. The handouts were read on 2026-12-02 (see README, "Sources").

export interface ExampleInput {
  name: string
  value: string
  sigma: string
  unit: string
}

export interface Example {
  id: string
  kind: 'sample' | 'worked'
  title: string
  /** One or two sentences on where the numbers come from. */
  note: string
  formula: string
  unit: string
  inputs: ExampleInput[]
  /** For worked examples: the source's own answer, as it prints it. */
  published?: string
  source?: { name: string; url: string }
  /** What the disagreement check should say on this example; the tests hold the app to it. */
  expect: 'agree' | 'disagree'
}

export const SOURCES = {
  bucknell: {
    name: 'Bucknell University, PHYS 211 lab handouts, Appendix A (fall 2024)',
    url: 'https://eg.bucknell.edu/~phys211/fa2024/handouts/lab/AppA_fa2024.pdf',
  },
  ubc: {
    name: 'UBC Okanagan, PHYS 231 lab manual, Appendix V: Uncertainties and Error Propagation',
    url: 'https://cmps-people.ok.ubc.ca/jbobowsk/phys231/Manual/Error%20Prop.pdf',
  },
  rochester: {
    name: 'University of Rochester, Physics Labs, Statistics & Error Propagation Tutorial',
    url: 'https://www.pas.rochester.edu/~dsowinsk/physlabs/assets/docs/SEtutorial.pdf',
  },
} as const

export const EXAMPLES: Example[] = [
  {
    id: 'pendulum-20',
    kind: 'sample',
    title: 'Pendulum, 20 swings timed',
    note: 'Length measured to the centre of the bob with a metre stick; the period is the time for 20 swings divided by 20, so the reaction time is shared across 20 swings.',
    formula: 'g = 4 pi^2 L / T^2',
    unit: 'm/s²',
    inputs: [
      { name: 'L', value: '0.962', sigma: '0.002', unit: 'm' },
      { name: 'T', value: '1.968', sigma: '0.005', unit: 's' },
    ],
    expect: 'agree',
  },
  {
    id: 'pendulum-1',
    kind: 'sample',
    title: 'Pendulum, one swing timed by hand',
    note: 'The same pendulum, but one swing timed on a phone stopwatch: reaction time at start and stop makes the period uncertain by about 0.3 s.',
    formula: 'g = 4 pi^2 L / T^2',
    unit: 'm/s²',
    inputs: [
      { name: 'L', value: '0.962', sigma: '0.002', unit: 'm' },
      { name: 'T', value: '1.97', sigma: '0.3', unit: 's' },
    ],
    expect: 'disagree',
  },
  {
    id: 'bucknell',
    kind: 'worked',
    title: 'Bucknell Appendix A: pendulum',
    note: 'The worked example in section A.1. The handout varies L and T by their uncertainties one at a time and adds the two changes in quadrature.',
    formula: 'g = 4 pi^2 L / T^2',
    unit: 'm/s²',
    inputs: [
      { name: 'L', value: '0.96', sigma: '0.01', unit: 'm' },
      { name: 'T', value: '1.97', sigma: '0.02', unit: 's' },
    ],
    published: 'g = 9.77 m/s², Δg = 0.22 m/s²',
    source: SOURCES.bucknell,
    expect: 'agree',
  },
  {
    id: 'ubc',
    kind: 'worked',
    title: 'UBC Okanagan Appendix V: falling object',
    note: 'The worked example in section C.1: g from a drop of y in time t, g = 2y/t², by the derivative method.',
    formula: 'g = 2 y / t^2',
    unit: 'cm/s²',
    inputs: [
      { name: 'y', value: '5.32', sigma: '0.02', unit: 'cm' },
      { name: 't', value: '0.103', sigma: '0.001', unit: 's' },
    ],
    published: 'Δg = 19.8 cm/s², reported as g = 10.0 ± 0.2 m/s²',
    source: SOURCES.ubc,
    expect: 'agree',
  },
  {
    id: 'rochester-power',
    kind: 'worked',
    title: 'Rochester tutorial: the same quantity twice',
    note: 'Treating A² as A times A with two independent uncertainties gives 100 ± 14, an underestimate. Differentiating the formula, as Error Bars does, counts A once.',
    formula: 'Z = A * A',
    unit: '',
    inputs: [{ name: 'A', value: '10', sigma: '1', unit: '' }],
    published: '(10 ± 1)² = 100 ± 20',
    source: SOURCES.rochester,
    expect: 'agree',
  },
  {
    id: 'rochester-sum',
    kind: 'worked',
    title: 'Rochester tutorial: a sum',
    note: 'Independent uncertainties of a sum add in quadrature: √(3² + 4²) = 5.',
    formula: 'Z = A + B',
    unit: '',
    inputs: [
      { name: 'A', value: '100', sigma: '3', unit: '' },
      { name: 'B', value: '6', sigma: '4', unit: '' },
    ],
    published: 'Z = 106 ± 5',
    source: SOURCES.rochester,
    expect: 'agree',
  },
  {
    id: 'rochester-product',
    kind: 'worked',
    title: 'Rochester tutorial: a product',
    note: 'Relative uncertainties of a product add in quadrature.',
    formula: 'Z = A B',
    unit: '',
    inputs: [
      { name: 'A', value: '100', sigma: '0.3', unit: '' },
      { name: 'B', value: '6', sigma: '0.4', unit: '' },
    ],
    published: 'Z = 600 ± 40',
    source: SOURCES.rochester,
    expect: 'agree',
  },
  {
    id: 'projectile',
    kind: 'sample',
    title: 'Projectile range at 45°',
    note: 'Launch angle read off a phone video to about ±6°. At 45° the range does not change to first order with the angle, so the derivative method says the angle adds nothing; the simulation shows it pulls the range down.',
    formula: 'R = v^2 sin(2 theta pi / 180) / g0',
    unit: 'm',
    inputs: [
      { name: 'v', value: '12.0', sigma: '0.2', unit: 'm/s' },
      { name: 'theta', value: '45', sigma: '6', unit: 'degrees' },
      { name: 'g0', value: '9.81', sigma: '0', unit: 'm/s²' },
    ],
    expect: 'disagree',
  },
]
