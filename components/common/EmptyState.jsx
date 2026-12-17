import Link from "next/link";

export default function EmptyState({ icon: Icon, title, description, actionHref, actionLabel }) {
  return (
    <div className="cm-card p-8 text-center flex flex-col items-center justify-center gap-3">
      {Icon && (
        <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-bold text-[#071B2D]">{title}</h3>
      {description && <p className="text-sm text-slate-500 max-w-md">{description}</p>}
      {actionHref && actionLabel && (
        <Link href={actionHref} className="cm-btn-primary mt-1">
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
