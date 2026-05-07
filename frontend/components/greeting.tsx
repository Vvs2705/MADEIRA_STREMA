interface GreetingProps {
  name?: string;
}

export function Greeting({ name = 'World' }: GreetingProps) {
  return <h1>Olá, {name}!</h1>;
}
