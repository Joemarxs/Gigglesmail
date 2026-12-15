/** The category buttons on the Cards page: one colour each, so they read as buttons you can press. */
const PALETTE = [
  { bg: '#FF8FB1', soft: 'rgba(255,143,177,.16)', text: '#3A0A1C' },   // pink
  { bg: '#FF5A6E', soft: 'rgba(255,90,110,.16)',  text: '#FFFFFF' },   // red
  { bg: '#5AA9FF', soft: 'rgba(90,169,255,.16)',  text: '#071A33' },   // blue
  { bg: '#F2B544', soft: 'rgba(242,181,68,.16)',  text: '#2B1B00' },   // gold
  { bg: '#3DBE7A', soft: 'rgba(61,190,122,.16)',  text: '#04210F' },   // green
  { bg: '#A98BFF', soft: 'rgba(169,139,255,.16)', text: '#1B0A44' },   // purple
  { bg: '#2FC4C4', soft: 'rgba(47,196,196,.16)',  text: '#032424' },   // teal
  { bg: '#FF9A4D', soft: 'rgba(255,154,77,.16)',  text: '#2E1200' },   // orange
];
// the usual occasions get a colour that suits them; any new category the admin adds gets one from its name
const KNOWN: Record<string, number> = { birthday: 7, love: 1, graduation: 2, wedding: 0, christmas: 4, playful: 5, event: 6 };

function colourFor(key: string, index: number) {
  if (key in KNOWN) return PALETTE[KNOWN[key]];
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[(h + index) % PALETTE.length];
}

export function CategoryPills({ options, value, onChange }: { options: { key: string; label: string }[]; value: string; onChange: (key: string) => void }) {
  return (
    <nav aria-label="Categories" className="relative max-w-6xl mx-auto px-4 sm:px-6">
      <ul className="flex gap-2 sm:gap-3 list-none p-0 m-0 overflow-x-auto sm:overflow-visible sm:flex-wrap sm:justify-center py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {options.map((o, i) => {
          const on = o.key === value;
          const c = colourFor(o.key, i);
          return (
            <li key={o.key} className="shrink-0">
              <button type="button" aria-pressed={on} onClick={() => onChange(o.key)}
                style={on ? { background: c.bg, borderColor: c.bg, color: c.text, boxShadow: `0 6px 18px -6px ${c.bg}` } : { background: c.soft, borderColor: c.bg, color: c.bg }}
                className="h-10 px-5 rounded-full text-[15px] font-semibold tracking-wide border-2 transition-all outline-none hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-white/60">
                {o.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
