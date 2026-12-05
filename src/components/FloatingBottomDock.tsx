import { Flame, Globe, Scale, ShoppingBag, Wallet } from 'lucide-react';

export type AppTabId = 'hot' | 'belanja' | 'duel' | 'tier' | 'living';

interface FloatingBottomDockProps {
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
}

export function FloatingBottomDock({
  activeTab,
  onSelectTab,
}: FloatingBottomDockProps) {
  const leftTabs: { id: AppTabId; label: string; icon: typeof Flame }[] = [
    { id: 'hot', label: 'Hot', icon: Flame },
    { id: 'belanja', label: 'Skala', icon: ShoppingBag },
  ];

  const rightTabs: { id: AppTabId; label: string; icon: typeof Globe }[] = [
    { id: 'tier', label: 'Tier', icon: Globe },
    { id: 'living', label: 'Hidup', icon: Wallet },
  ];

  const isDuelActive = activeTab === 'duel';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-50 flex justify-center px-3 sm:bottom-4">
      <nav
        aria-label="Navigasi Utama"
        className="platinum-foil pointer-events-auto relative flex w-full max-w-lg items-center justify-between rounded-2xl px-2 py-1.5 sm:px-4"
      >
        <div className="flex flex-1 items-center justify-around gap-1">
          {leftTabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`dock-tab-${id}`}
                onClick={() => onSelectTab(id)}
                className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900/10 text-[#007FA3] dark:bg-white/10 dark:text-[#22C3E6]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Center Raised Alipay-Style Floating Button ("Duel") */}
        <div className="relative mx-1 flex shrink-0 flex-col items-center sm:mx-3">
          <button
            type="button"
            data-testid="dock-tab-duel"
            onClick={() => onSelectTab('duel')}
            aria-label="Duel"
            className={`-mt-6 flex h-14 w-16 flex-col items-center justify-center rounded-2xl border shadow-xl transition-transform active:scale-95 sm:w-20 ${
              isDuelActive
                ? 'border-[#5CE1FF]/60 bg-gradient-to-b from-[#29D3F5] to-[#009BC2] text-zinc-950 shadow-[#00ADD8]/25'
                : 'border-slate-900/20 bg-gradient-to-b from-[#d9dfe8] to-[#b8c2d0] text-slate-900 hover:border-[#007FA3]/60 dark:border-white/20 dark:from-[#2B313E] dark:to-[#171A21] dark:text-zinc-100 dark:hover:border-[#22C3E6]/60'
            }`}
          >
            <Scale className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="mt-0.5 text-[10px] font-extrabold leading-none whitespace-nowrap">
              Duel
            </span>
          </button>
        </div>

        <div className="flex flex-1 items-center justify-around gap-1">
          {rightTabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`dock-tab-${id}`}
                onClick={() => onSelectTab(id)}
                className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900/10 text-[#007FA3] dark:bg-white/10 dark:text-[#22C3E6]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
