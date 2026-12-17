import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <>
      <h1>Página no encontrada</h1>
      <p>
        La dirección no existe. <Link to="/">Volver al inicio</Link>
      </p>
    </>
  );
}
