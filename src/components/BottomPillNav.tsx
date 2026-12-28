import { Layers, Printer, User } from 'lucide-react';

export type NavTab = 'inventory' | 'printers' | 'account';

interface BottomPillNavProps {
  activeTab: NavTab;
  wishlistCount: number;
  hasPendingAlert?: boolean;
  onChangeTab: (tab: NavTab) => void;
}

const TAB_ORDER: readonly NavTab[] = ['inventory', 'printers', 'account'];

export function BottomPillNav({
  activeTab,
  wishlistCount,
  hasPendingAlert = false,
  onChangeTab,
}: BottomPillNavProps) {
  const activeIndex = Math.max(0, TAB_ORDER.indexOf(activeTab));

  const items: Array<{
    id: NavTab;
    label: string;
    icon: typeof Layers;
    badge?: number;
    dot?: boolean;
  }> = [
    { id: 'inventory', label: 'Inventory', icon: Layers },
    { id: 'printers', label: 'Printers', icon: Printer, dot: hasPendingAlert },
    {
      id: 'account',
      label: 'Account',
      icon: User,
      badge: wishlistCount > 0 ? wishlistCount : undefined,
    },
  ];

  return (
    <div className="pointer-events-none fixed bottom-4 left-0 right-0 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto relative grid grid-cols-3 items-center rounded-full border-2 border-[var(--vault-nav-border)] bg-[var(--vault-nav-bg)] p-1 shadow-lg"
      >
        {/* Solid sliding active pill indicator */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc((100%-8px)/3)] rounded-full bg-[var(--vault-nav-pill)] transition-transform duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />

        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative z-10 flex h-11 min-w-[96px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-highlight)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-nav-bg)] sm:min-w-[114px] sm:text-[13px] ${
                active
                  ? 'font-semibold text-[var(--vault-nav-pill-ink)]'
                  : 'text-[var(--vault-nav-ink)] hover:text-[var(--vault-nav-ink-hover)]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.25 : 2} />
              <span className="whitespace-nowrap">{item.label}</span>
              {typeof item.badge === 'number' && (
                <span
                  className={`font-mono text-[10px] font-semibold tabular-nums ${
                    active ? 'opacity-85 text-[var(--vault-nav-pill-ink)]' : 'text-[var(--vault-highlight)]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {item.dot && !active && (
                <span
                  className="inline-block h-2 w-2 rounded-full bg-[var(--vault-danger-bg)]"
                  aria-label="Print finished alert pending"
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
