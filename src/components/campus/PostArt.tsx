import type { Postcard } from "./model";

// Each drawing uses the right edge of the postcard as its anchor.
export function PostArt({ theme }: Pick<Postcard, "theme">) {
  return (
    <svg
      className="postArt"
      viewBox="0 0 340 210"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
      fill="none"
      stroke="#142442"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {theme === "thanks" && (
        <>
          <g stroke="none">
            <circle cx="215" cy="118" r="91" fill="#82dffe" />
            <path
              d="M22 210q-1-35 51-32 1-35 52-29 11-40 67-38l80 2q21-33 41-5 1-32 40-40v142"
              fill="#bdeefe"
            />
            <path
              d="M70 210q15-16 31-12 3-25 45-24c11-67 87-58 113-22q11-15 32-5 8-35 58-27v90"
              fill="#f4fffc"
            />
            <path
              d="M75 65c0-13 9-19 20-18 9-30 50-28 53 1 14-1 21 6 20 17z"
              fill="#e8fcff"
            />
          </g>
          <path
            d="M7 166q74-80 85-41c14 40-53 14 33-29"
            stroke="#fff"
            strokeDasharray="6 8"
            strokeWidth="2.6"
          />
          <g className="mailFly">
            <g transform="rotate(-11 205 105)">
              <path d="m131 94 63-56q10-9 20-1l62 55v76H131z" fill="#f29c31" />
              <rect
                x="146"
                y="47"
                width="115"
                height="108"
                rx="10"
                fill="#fffdf2"
              />
              <path d="M158 60h29m-29 9h15" stroke="#aacdeb" />
              <path
                d="M206 113c-17-9-36-25-27-40 7-11 20-7 27 3 9-12 22-12 27-3 8 15-12 32-27 40Z"
                fill="#ff5764"
              />
              <path d="M187 79q1-5 6-4" stroke="#ffedcc" />
              <path
                d="M131 92l74 46 71-46v76q0 11-11 11H142q-11 0-11-11Z"
                fill="#ffc334"
              />
              <path
                d="m133 174 64-48q9-7 16 0l61 48q-2 5-10 5H142q-7 0-9-5Z"
                fill="#ffe375"
              />
              <path d="M154 168h43" stroke="#fffde0" />
              <path d="m125 112-14-1m12 13-22 4" stroke="#fff" />
            </g>
          </g>
          <path
            d="M275 52q-13-22 1-23 6-1 8 7 3-13 14-10 12 14-23 26Z"
            fill="#ff7079"
            strokeWidth="3"
          />
        </>
      )}
      {theme === "spark" && (
        <>
          <g stroke="none">
            <circle cx="210" cy="110" r="91" fill="#ffe279" />
            <circle cx="210" cy="116" r="77" fill="#fff1a2" />
            <path
              d="M14 210q40-36 114-52l57-9q86 3 164-79v150"
              fill="#ff9553"
            />
            <path d="M64 210q38-42 136-42t147-52v98" fill="#fc6e4a" />
            <path d="M206 210q90 0 138-56v59" fill="#d93b43" />
          </g>
          <g stroke="#fffbe7" strokeWidth="5">
            <path d="M116 118h-33m54 17H59m81 18h-32M300 75h26M285 88h23" />
          </g>
          <g className="blaze">
            <path
              fill="#f54435"
              d="M153 81q16 2 18 17c21-29-9-51 39-78-6 33 28 35 25 69q20-13 16-37 59 68 8 115-31 29-85 9c-54-26-23-76-21-95Z"
            />
            <path
              fill="#ff8f24"
              stroke="none"
              d="M162 102q4 8 13 13c30-17 14-54 31-65q25 27 22 53 24-4 30-27 39 103-51 104-60-4-45-78Z"
            />
            <path
              fill="#ffe565"
              stroke="none"
              d="M167 138q2-20 29-32 18-12 12-23 23 20 24 38l13-12q22 64-37 68-34 0-41-39Z"
            />
            <g transform="rotate(-7 209 130)">
              <path d="m181 125 13 5-13 5m54-10-12 5 12 5" />
              <path fill="#f46e6c" d="M199 137q9 2 19 0c0 18-18 17-19 0Z" />
              <path d="M178 141h9m44 0h9" stroke="#ff927a" strokeWidth="6" />
            </g>
            <path
              d="M167 56q-21 15-23-12c10 2 19 4 23 12Z"
              fill="#ff5553"
              strokeWidth="2.7"
            />
          </g>
        </>
      )}
      {theme === "launch" && (
        <>
          <circle cx="218" cy="108" r="90" fill="#7369dd" stroke="none" />
          <path stroke="none" fill="#f19c93" d="m34 210 170-103 55 24-80 79Z" />
          <path stroke="none" fill="#ffe06e" d="m60 210 144-96 36 14-82 82Z" />
          <path stroke="none" fill="#fffcda" d="m88 210 124-92 15 9-94 83Z" />
          <path
            fill="#c0c6ff"
            stroke="none"
            d="M16 210q9-21 35-22 30-45 79-6 41-22 60 3 21-28 55-19 5-26 39-21 19-31 62-24v96Z"
          />
          <path
            fill="#eef2ff"
            stroke="none"
            d="M130 210q10-10 36-3 9-15 32-7 29-31 61-5 42-19 63-10 1-15 27-20v52Z"
          />
          <g transform="rotate(-19 110 54)">
            <circle cx="110" cy="54" r="24" fill="#fa92c0" strokeWidth="2.8" />
            <path
              d="M87 48q21 8 46-1M98 70q14 5 28-1"
              stroke="#de6095"
              strokeWidth="4"
            />
            <path
              d="M85 48c-62 24 109 23 51 0l-2 5q22 5-24 5T86 53Z"
              fill="#ffe478"
              strokeWidth="2.4"
            />
          </g>
          <image
            className="mailRocket"
            href="/roket.svg"
            width="206"
            height="206"
            x="119"
            y="-7"
          />
        </>
      )}
      {theme === "prize" && (
        <>
          <circle cx="211" cy="111" r="92" fill="#8ceecc" stroke="none" />
          <path
            fill="#bff9dc"
            stroke="none"
            d="m211 111-89 22 1-42 88 20-71-59 36-27 35 86-14-93h33l-19 93 54-74 23 24-77 50 93-13-1 47Z"
          />
          <path
            fill="#16a68f"
            stroke="none"
            d="M5 210q67-51 107-34 11-22 39-14l122-3q33-28 73-36v87"
          />
          <path
            fill="#087c79"
            stroke="none"
            d="M50 210q67-36 139-22 81-11 158-35v57"
          />
          <g fill="#62d595" strokeWidth="3">
            <path d="M163 190q-55-19-56-70 39 19 36 48-15-44 2-55 20 54 18 77Z" />
            <path d="M267 194q-3-53 14-67 10 16-3 43 24-61 45-53-2 55-56 77Z" />
          </g>
          <image
            className="postCup"
            href="/piala.svg"
            x="102"
            y="5"
            width="215"
            height="202"
          />
          <path
            d="m96 86-9-8m212-35 8-11m-206 126-10-3"
            stroke="#fff67a"
            strokeWidth="7"
          />
        </>
      )}
      <g strokeWidth="2.6" fill="#fff385" className="glintMail">
        <path d="M298 75q3 15 13 16-10 2-13 16-3-14-13-16 10-1 13-16Z" />
        <path d="M118 82q2 11 10 12-8 0-10 12-2-12-10-12 8-1 10-12Z" />
        <path d="M70 37q1 8 8 10-7 1-8 10-2-9-8-10 6-2 8-10Z" />
      </g>
    </svg>
  );
}
