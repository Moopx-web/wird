import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { useEffect } from 'react';
import { X } from 'lucide-react';

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-2xl border border-line/70 bg-surface/90 shadow-card', className)}>{children}</section>;
}

export function SectionTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-arabic text-xl font-extrabold text-ink">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg';
};

export function Button({ variant = 'primary', size = 'md', className = '', ...props }: ButtonProps) {
  const variants = {
    primary: 'bg-primary text-ink hover:bg-primary/85 shadow-glow',
    outline: 'border border-accent/40 text-ink hover:bg-accent/10',
    ghost: 'text-accent hover:bg-accent/10',
    danger: 'bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25',
    soft: 'bg-accent/12 text-ink hover:bg-accent/20',
  };
  const sizes = { sm: 'px-3 py-1.5 text-xs', md: 'px-5 py-2.5 text-sm', lg: 'px-7 py-3 text-base' };
  return (
    <button
      {...props}
      className={cn('inline-flex items-center justify-center gap-2 rounded-xl font-medium transition disabled:cursor-not-allowed disabled:opacity-50', variants[variant], sizes[size], className)}
    />
  );
}

export function Field({ label, hint, error, children, className = '' }: {
  label: string; hint?: string; error?: string; children: ReactNode; className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-2 block text-sm font-medium text-ink">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-danger">{error}</span> : hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

const controlClass = 'w-full rounded-xl border border-line bg-canvas/70 px-4 py-2.5 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(controlClass, props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(controlClass, props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(controlClass, 'min-h-24 resize-y', props.className)} />;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'primary' }) {
  const tones = {
    neutral: 'bg-accent/10 text-accent border-accent/20',
    success: 'bg-success/10 text-success border-success/25',
    warning: 'bg-warning/10 text-warning border-warning/25',
    danger: 'bg-danger/10 text-danger border-danger/25',
    primary: 'bg-primary/20 text-ink border-primary/40',
  };
  return <span className={cn('inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium', tones[tone])}>{children}</span>;
}

export function ProgressBar({ value, tone = 'primary', label }: { value: number; tone?: 'primary' | 'success' | 'accent'; label?: string }) {
  const colors = { primary: 'bg-primary', success: 'bg-success', accent: 'bg-accent' };
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div>
      {label && <div className="mb-2 flex justify-between text-xs text-muted"><span>{label}</span><span>{Math.round(pct)}٪</span></div>}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn('h-full rounded-full transition-all duration-500', colors[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function StatTile({ label, value, suffix, hint, icon }: {
  label: string; value: string | number; suffix?: string; hint?: string; icon?: ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-muted">{label}</p>
          <p className="mt-2 font-arabic text-2xl font-extrabold text-ink">{value}{suffix && <span className="ms-1 text-sm font-normal text-accent">{suffix}</span>}</p>
          {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
        </div>
        {icon && <div className="rounded-xl bg-primary/15 p-2.5 text-accent">{icon}</div>}
      </div>
    </Card>
  );
}

export function EmptyState({ title, description, action, icon }: {
  title: string; description?: string; action?: ReactNode; icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      {icon && <div className="mb-4 rounded-2xl bg-primary/15 p-4 text-accent">{icon}</div>}
      <h3 className="font-arabic text-lg font-bold text-ink">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide = false }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-label={title} onMouseDown={onClose}>
      <div className={cn('max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-2xl scroll-slim', wide ? 'max-w-3xl' : 'max-w-lg')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="font-arabic text-xl font-extrabold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="إغلاق" className="rounded-lg p-2 text-muted hover:bg-accent/10 hover:text-ink"><X size={18} /></button>
        </div>
        <div className="space-y-4">{children}</div>
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'تأكيد' }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: string; confirmLabel?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<>
      <Button variant="ghost" onClick={onClose}>إلغاء</Button>
      <Button variant="danger" onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
    </>}>
      <p className="text-sm leading-7 text-muted">{message}</p>
    </Modal>
  );
}

export function Tabs<T extends string>({ items, value, onChange }: {
  items: Array<{ value: T; label: string }>; value: T; onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 rounded-xl border border-line bg-canvas/60 p-1.5" role="tablist">
      {items.map((item) => (
        <button key={item.value} role="tab" aria-selected={value === item.value} onClick={() => onChange(item.value)}
          className={cn('rounded-lg px-4 py-2 text-sm transition', value === item.value ? 'bg-primary text-ink' : 'text-muted hover:bg-accent/10 hover:text-ink')}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Table({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={cn('w-full overflow-x-auto scroll-slim', className)}><table className="w-full min-w-[640px] text-start text-sm">{children}</table></div>;
}

export function TH({ children }: { children: ReactNode }) {
  return <th className="border-b border-line px-4 py-3 text-start text-xs font-medium text-muted">{children}</th>;
}

export function TD({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <td className={cn('border-b border-line/50 px-4 py-3 text-start text-ink', className)}>{children}</td>;
}

export function PageHeader({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-arabic text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}
