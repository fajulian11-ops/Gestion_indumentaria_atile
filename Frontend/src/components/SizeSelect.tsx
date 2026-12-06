import { SIZES } from '../domain/sizes';
import { inputCls } from './ui';

// Talle: se elige de la lista definida. Si una prenda vieja tiene un talle que no está en la lista,
// se muestra igual para no perderlo hasta que lo cambie.
export default function SizeSelect({
  value, onChange, label, className = '',
}: { value: string; onChange: (size: string) => void; label: string; className?: string }) {
  const legacy = value !== '' && !(SIZES as readonly string[]).includes(value);
  return (
    <select aria-label={label} className={`${inputCls} ${className}`} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Elegí</option>
      {legacy && <option value={value}>{value}</option>}
      {SIZES.map((sz) => <option key={sz} value={sz}>{sz}</option>)}
    </select>
  );
}
