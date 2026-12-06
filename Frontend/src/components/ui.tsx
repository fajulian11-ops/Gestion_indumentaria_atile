import { useEffect, useRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LotStatus, PaymentStatus } from '../types/models';
import { money } from '../lib/money';

export const inputCls =
  'min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-ink disabled:bg-stone-100';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-white p-4 ${className}`}>{children}</div>;
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-white',
  secondary: 'border border-accent bg-white text-accent',
  ghost: 'text-accent',
  danger: 'border border-red-700 bg-white text-red-700',
};

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...rest
}: { variant?: Variant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`min-h-11 rounded-lg px-4 text-sm font-medium disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}

export function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs text-muted">{label}</label>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] font-semibold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export const Th = ({ children, right = false }: { children?: ReactNode; right?: boolean }) => (
  <th className={`p-2.5 text-xs font-medium text-muted ${right ? 'text-right' : 'text-left'}`}>{children}</th>
);

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-xl bg-white p-5 outline-none ${wide ? 'max-w-3xl' : 'max-w-md'}`}>
        <h2 className="mb-4 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title, message, confirmLabel, onConfirm, onCancel,
}: { title: string; message: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="mb-5 text-sm text-muted">{message}</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

export function StatusPill({ status, pct }: { status: LotStatus | null; pct?: number }) {
  const base = 'inline-block rounded-full px-2 py-0.5 text-xs';
  if (status === 'RECOVERED') return <span className={`${base} bg-green-100 text-green-800`}>Recuperado</span>;
  if (status === 'RECOVERING')
    return <span className={`${base} bg-amber-100 text-amber-800`}>{`Recuperando · ${Math.round(pct ?? 0)}%`}</span>;
  if (status === 'NO_SALES') return <span className={`${base} bg-stone-200 text-muted`}>Sin ventas</span>;
  return <span className={`${base} bg-stone-200 text-muted`}>—</span>;
}

// Estado de pago de una venta. Si está pendiente, muestra lo que falta cobrar (lo escribe ella).
export function PaymentPill({ status, pendingAmount }: { status: PaymentStatus; pendingAmount: number | null }) {
  const base = 'inline-block rounded-full px-2 py-0.5 text-xs';
  if (status === 'PENDING')
    return <span className={`${base} bg-amber-100 text-amber-800`}>{pendingAmount != null ? `Pendiente · falta ${money(pendingAmount)}` : 'Pendiente'}</span>;
  return <span className={`${base} bg-green-100 text-green-800`}>Pagado</span>;
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-xl border border-line bg-white p-8 text-center text-sm text-muted">{children}</div>
);

// campo numérico: el 0 se muestra vacío para poder escribir sin dejar ceros adelante
export const numVal = (n: number) => (n === 0 ? '' : String(n));
