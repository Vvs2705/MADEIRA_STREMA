import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Greeting } from '../greeting';

describe('Greeting', () => {
  it('renders with default name', () => {
    render(<Greeting />);

    expect(screen.getByRole('heading')).toHaveTextContent('Olá, World!');
  });

  it('renders with custom name', () => {
    render(<Greeting name="João" />);

    expect(screen.getByRole('heading')).toHaveTextContent('Olá, João!');
  });

  it('renders greeting text', () => {
    render(<Greeting name="Maria" />);

    expect(screen.getByText(/olá/i)).toBeInTheDocument();
  });
});
