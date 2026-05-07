# Frontend Tests

## Setup

```bash
npm install
```

## Rodar Testes

```bash
# Modo watch
npm run test

# Com UI
npm run test:ui

# Com coverage
npm run test:cov
```

## Estrutura

Testes ficam junto aos componentes em `__tests__/`:

```
components/
├── greeting.tsx
└── __tests__/
    └── greeting.test.tsx
```

## Fixtures e Helpers

### Renderizar componente

```typescript
import { render, screen } from '@testing-library/react';

describe('Component', () => {
  it('should render', () => {
    render(<Component />);
    
    expect(screen.getByText(/texto/i)).toBeInTheDocument();
  });
});
```

### Interação com usuário

```typescript
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('should handle click', async () => {
  const user = userEvent.setup();
  render(<Button onClick={vi.fn()}>Click me</Button>);
  
  await user.click(screen.getByRole('button'));
  
  expect(mockFn).toHaveBeenCalled();
});
```

## Mocks

Mocks globais disponíveis em `tests/setup.ts`:
- `next/navigation` (useRouter, usePathname, useSearchParams)
- `window.matchMedia`

Adicione mocks adicionais conforme necessário.

## Boas Práticas

1. **AAA Pattern** — Arrange, Act, Assert
2. **Query Semanticamente** — `getByRole` > `getByTestId` > `getByText`
3. **Aguardar Async** — `userEvent.setup()`, `waitFor`, `findBy`
4. **Sem Implementation Details** — Teste comportamento, não estado interno
5. **Uma coisa por teste** — Não misture múltiplas asserções

## Estrutura de um teste

```typescript
describe('QuotationForm', () => {
  it('submits form with valid data', async () => {
    // Arrange
    const user = userEvent.setup();
    const handleSubmit = vi.fn();
    render(<QuotationForm onSubmit={handleSubmit} />);

    // Act
    await user.type(screen.getByLabelText('Produto'), 'Palet');
    await user.type(screen.getByLabelText('Quantidade'), '100');
    await user.click(screen.getByRole('button', { name: /enviar/i }));

    // Assert
    expect(handleSubmit).toHaveBeenCalledWith({
      product: 'Palet',
      quantity: '100',
    });
  });
});
```

## Coverage Target

Alvo: **80%** de cobertura

```bash
npm run test:cov
# html report em coverage/
```
