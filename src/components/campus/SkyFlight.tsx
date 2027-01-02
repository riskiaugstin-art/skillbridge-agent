import { useState } from "react";
import { Pause, Play } from "lucide-react";

export function SkyFlight() {
  const [paused, setPaused] = useState(false);
  return (
    <div className={"flight" + (paused ? " resting" : "")}>
      <svg
        viewBox="0 0 620 435"
        fill="none"
        role="img"
        aria-label="Maskot buku SUMUHUN terbang di atas pesawat kertas di antara bintang dan planet"
      >
        <defs>
          <path
            id="sparkle"
            d="M0-20Q2-4 16 0Q3 3 0 20Q-3 3-16 0Q-2-3 0-20Z"
            fill="#ffda31"
            stroke="#142746"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            id="puff"
            d="M1 48Q-2 27 21 27Q26 8 43 13C49-8 99-5 98 28Q123 21 124 48Z"
          />
          <linearGradient id="flightGlow" x2="0" y2="1">
            <stop stopColor="#a1f6f8" stopOpacity=".35" />
            <stop offset="1" stopColor="#83f7e5" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="316" cy="225" r="190" fill="url(#flightGlow)" />
        <g
          stroke="#fffbe9"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="6 11"
          opacity=".84"
        >
          <path d="M10 354C121 339 142 218 72 244S101 342 236 316" />
          <path d="M385 134C630 260 608 53 487 97C358 138 518 322 603 214" />
        </g>
        <g fill="#d8f2ff" className="clouds">
          <use href="#puff" transform="translate(23 115) scale(.8)" />
          <use href="#puff" transform="translate(377 31) scale(.47)" />
          <use href="#puff" transform="translate(455 322) scale(.96)" />
        </g>
        <g
          className="moonDrift"
          stroke="#132543"
          strokeWidth="3.5"
          strokeLinejoin="round"
        >
          <g transform="translate(518 90) rotate(-27)">
            <circle r="48" fill="#ff8b96" />
            <path
              d="M-38-29Q-15-6 42-21M-44 9Q-22 32 42 19"
              stroke="#d7536c"
              strokeWidth="8"
            />
            <path
              d="M-48-7C-119 9-49 20 0 20S117 7 48-7L48 1Q90 8 0 8T-48 1Z"
              fill="#ffda34"
            />
            <path
              d="M-21-32Q-8-41 7-39"
              stroke="#fff3ea"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        </g>
        <g className="twinkles">
          <use href="#sparkle" x="147" y="69" />
          <use href="#sparkle" x="517" y="217" />
          <use href="#sparkle" transform="translate(398 393) scale(.78)" />
          <use href="#sparkle" transform="translate(39 200) scale(.6)" />
          <use href="#sparkle" transform="translate(576 152) scale(.49)" />
        </g>
        <g
          className="flyer"
          stroke="#142443"
          strokeWidth="4.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path
            d="M85 359l80-28m-34 47 94-34m-26 45 40-14"
            stroke="#bffff9"
            strokeWidth="5"
          />
          <path d="M99 292L573 228 198 355 168 313Z" fill="#d8eaff" />
          <path d="M197 319L573 228 231 398Z" fill="#86baff" />
          <path d="M231 398L267 333 573 228Z" fill="#265fb1" />
          <image
            href="/sahabat.svg"
            x="130"
            y="16"
            width="333"
            height="294"
            transform="rotate(-2 300 155)"
          />
          <path d="M196 319L573 228 385 379 244 338 231 398Z" fill="#fffdf5" />
          <path d="M196 319L573 228 244 338L231 398Z" fill="#afd2ff" />
          <path
            d="M267 345L531 260 510 277 292 352Z"
            fill="#ff7162"
            strokeWidth="3"
          />
          <path d="M309 357L470 310" stroke="#ffcd2a" strokeWidth="7" />
          <path d="M153 275L107 195" stroke="#132340" strokeWidth="6" />
          <g className="pennant">
            <path
              d="M113 204Q75 222 41 204L51 185 32 166Q66 182 98 164Z"
              fill="#ffd62a"
            />
            <path d="M62 191l13 8 14-22" stroke="#0b766b" strokeWidth="6" />
          </g>
        </g>
      </svg>
      <button
        type="button"
        className="motionControl"
        aria-label={paused ? "Putar animasi" : "Jeda animasi"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </div>
  );
}
