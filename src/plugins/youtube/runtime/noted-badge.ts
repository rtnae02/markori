// The bookmark on a thumbnail whose video appears in a note folder. It is only a mark:
// clicks pass through to the thumbnail link.
// Inset the 1px stroke so the ribbon and its V-shaped notch keep their bounds.
const RIBBON_OUTLINE_MASK = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 44"><path d="M.5.5H31.5V43.195L16 35.522 .5 43.195Z" fill="none" stroke="white" stroke-width="1"/></svg>',
)}`;

export const YOUTUBE_NOTED_BADGE_CSS = `
  .iruda-youtube-register-ribbon {
    box-sizing: border-box; position: absolute; top: 0; left: 8px; z-index: 5;
    display: block; width: 32px; height: 44px; color: #fff; pointer-events: none;
  }
  .iruda-youtube-register-ribbon::before {
    content: ""; position: absolute; inset: 0; background: #000;
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%);
  }
  .iruda-youtube-register-ribbon::after {
    content: ""; position: absolute; inset: 0;
    background: rgba(255, 255, 255, .4);
    mask: url("${RIBBON_OUTLINE_MASK}") center / 100% 100% no-repeat;
  }
  html[dark] .iruda-youtube-register-ribbon { color: #000; }
  html[dark] .iruda-youtube-register-ribbon::before { background: #fff; }
  html[dark] .iruda-youtube-register-ribbon::after { background: rgba(0, 0, 0, .35); }
  .iruda-youtube-register-ribbon > svg {
    position: absolute; top: 10px; left: 7px; width: 18px; height: 18px;
    fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;
  }
`;
