import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
  it("shows the Luna's Games heading", () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: "Luna's Games" })).toBeInTheDocument()
  })
})
