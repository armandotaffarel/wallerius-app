import React, { useEffect } from "react";

const LOGO = "https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/010368818_logo.png";

export default function AuthShell({ title, subtitle, children, footer }) {
  useEffect(() => {
    document.title = `${title} · Wallerius App`;
  }, [title]);

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="sidebar-topo hidden flex-col justify-between p-12 lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white/10 ring-1 ring-white/15">
            <img src={LOGO} alt="Wallerius App" className="h-8 w-8 object-contain" />
          </div>
          <div>
            <p className="font-heading text-lg font-semibold text-white">Wallerius App</p>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/50">Wallerius Agro</p>
          </div>
        </div>

        <div className="max-w-sm">
          <h2 className="font-heading text-3xl font-semibold leading-tight text-white">
            Do primeiro contato à apólice emitida.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/60">
            CRM, cotações, fechamentos e comissões da corretora em um só lugar.
          </p>
        </div>

        <p className="text-xs text-white/40">Acesso restrito à equipe Wallerius.</p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src={LOGO} alt="Wallerius App" className="h-9 w-9 object-contain" />
            <span className="font-heading text-lg font-semibold">Wallerius App</span>
          </div>

          <div className="rounded-2xl border border-border bg-card p-8 shadow-soft">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>

          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}