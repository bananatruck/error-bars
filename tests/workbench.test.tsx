import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Workbench } from '../src/ui/Workbench.tsx'

describe('the calculator', () => {
  it('opens on the hand-timed pendulum, labelled as sample data, with the warning', () => {
    render(<Workbench />)
    expect(screen.getByText('Sample data, made up for this app')).toBeInTheDocument()
    expect(screen.getByText('These two disagree.')).toBeInTheDocument()
  })

  it('loads a worked example with its source and published answer', async () => {
    const user = userEvent.setup()
    render(<Workbench />)
    await user.click(screen.getByRole('button', { name: 'Bucknell Appendix A: pendulum' }))
    expect(screen.getByText('Worked example from a lab handout')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Bucknell University/ })).toHaveAttribute('href', expect.stringContaining('bucknell.edu'))
    expect(screen.getByText('The two agree.')).toBeInTheDocument()
    // Rounding, draws and seed are settings, not new numbers: the example, its source and its published answer stay.
    await user.selectOptions(screen.getByLabelText('Significant figures'), '2')
    await user.selectOptions(screen.getByLabelText('Draws'), '10000')
    expect(screen.getByText('Worked example from a lab handout')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Bucknell Appendix A: pendulum' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Its published answer:/)).toBeInTheDocument()
    expect(screen.queryByText('Your own numbers')).not.toBeInTheDocument()
  })

  it('adds a row for a new quantity and says the numbers are now the student\'s own', async () => {
    const user = userEvent.setup()
    render(<Workbench initial="pendulum-20" />)
    const formula = screen.getByLabelText('Formula')
    await user.clear(formula)
    await user.type(formula, 'E = m c')
    expect(screen.getByText('Your own numbers')).toBeInTheDocument()
    expect(screen.getByLabelText('Value of m')).toBeInTheDocument()
    expect(screen.getByText('Type a value and an uncertainty for m, c.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Value of m'), '2')
    await user.type(screen.getByLabelText('Uncertainty of m'), '0.1')
    await user.type(screen.getByLabelText('Value of c'), '3')
    await user.type(screen.getByLabelText('Uncertainty of c'), '0')
    const results = screen.getByRole('region', { name: 'Results' })
    expect(within(results).getAllByText(/6\.0 ± 0\.3/).length).toBeGreaterThan(0)
  })

  it('points at a formula error', async () => {
    const user = userEvent.setup()
    render(<Workbench />)
    const formula = screen.getByLabelText('Formula')
    await user.clear(formula)
    await user.type(formula, 'g = log(x)')
    expect(screen.getByText(/"log" is ambiguous/)).toBeInTheDocument()
  })
})
