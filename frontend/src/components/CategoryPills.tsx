/** The category buttons on the Designs page: plain pills, "All" first, then the admin's categories in their order. */
export function CategoryPills({ options, value, onChange }: { options: { key: string; label: string }[]; value: string; onChange: (key: string) => void }) {
  return (
    <nav aria-label="Categories" className="relative max-w-6xl mx-auto px-4 sm:px-6">
      <ul className="flex gap-2 sm:gap-3 list-none p-0 m-0 overflow-x-auto sm:overflow-visible sm:flex-wrap sm:justify-center py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {options.map((o) => {
          const on = o.key === value;
          return (
            <li key={o.key} className="shrink-0">
              <button type="button" aria-pressed={on} onClick={() => onChange(o.key)}
                className={`h-10 px-5 rounded-full text-[15px] font-medium tracking-wide border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#F4C77E]/60 ${on
                  ? 'bg-[#F4C77E] border-[#F4C77E] text-[#0A0F1E]'
                  : 'bg-transparent border-white/25 text-white/80 hover:border-white/60 hover:text-white'}`}>
                {o.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
