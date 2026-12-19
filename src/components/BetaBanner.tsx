import { ARCADE_TICKER_ITEMS } from '../game/constants';

export function BetaBanner() {
  return (
    <div
      className="relative z-30 w-full overflow-hidden border-b border-[#F5B731]/25 bg-[#12161F]/95 backdrop-blur-sm"
      role="region"
      aria-label="Game highlights"
    >
      <div className="f2pg-marquee-track flex items-center py-2">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="flex shrink-0 items-center gap-6 pr-12 text-xs font-semibold tracking-wide text-[#F5B731] sm:text-[13px]"
          >
            {ARCADE_TICKER_ITEMS.map((item, itemIdx) => (
              <span key={itemIdx} className="inline-flex items-center gap-6 whitespace-nowrap">
                <span>{item}</span>
                <span aria-hidden="true" className="text-[#E04F45]">
                  ■
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
