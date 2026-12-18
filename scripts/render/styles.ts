// CSS animations for the cluster SVG, ported from design/reference.html.
// Rule: anything that must end in a final state is a CSS animation (so reduced motion can stop it
// and leave that state). SMIL is only used for packets and sweepers, which reduced motion hides.

export const CSS = `
.flow{animation:flow 1.1s linear infinite}
@keyframes flow{to{stroke-dashoffset:-16}}
.typed{animation-name:type;animation-fill-mode:both}
@keyframes type{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.caret{animation:blink 1s steps(1,end) infinite}
.shift{animation-name:shift;animation-fill-mode:both}
@keyframes blink{50%{opacity:0}}
.fadein{animation:fade .8s ease 2.5s both}
.fadein-late{animation:fade 1s ease 2.2s both}
@keyframes fade{from{opacity:0}}
.led{animation:led 2.6s steps(1,end) infinite}
@keyframes led{0%{opacity:1}55%{opacity:.3}70%{opacity:1}}
.cpglow{opacity:0;animation:hb 3.2s ease-in-out infinite}
@keyframes hb{50%{opacity:1}}
.rec{animation:blink 1.4s steps(1,end) infinite}
.draw{stroke-dasharray:1;animation:draw 2.4s ease-out .6s both}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.grow{transform-box:fill-box;transform-origin:left center;animation:grow 1.1s ease-out both}
@keyframes grow{from{transform:scaleX(0)}}
.rollout{animation:rollout .02s linear both}
@keyframes rollout{0%,99%{fill:#f2c14b;opacity:.6}100%{fill:#62d977;opacity:1}}
.st-run{animation:showin .01s linear both}
.st-create{opacity:0;animation:hideout .01s linear both}
@keyframes showin{from{opacity:0}to{opacity:1}}
@keyframes hideout{from{opacity:1}to{opacity:0}}
.scrape{animation:blink 1.6s steps(1,end) infinite}
.scan{animation-name:scan;animation-duration:3.6s;animation-timing-function:linear;animation-delay:1.2s;animation-iteration-count:infinite;animation-fill-mode:both}
.tick{animation:fade .5s steps(3,end) both}
.ping{transform-box:fill-box;transform-origin:center;animation:ping 1.8s ease-out 2.8s infinite both}
@keyframes ping{0%{transform:scale(1);opacity:.9}100%{transform:scale(4);opacity:0}}
.head{animation:blink 1.8s steps(1,end) infinite}
.post{animation:post .5s steps(1,end) both}
@keyframes post{0%{opacity:.15}}
.halo{opacity:0;animation:halo 2.4s ease-in-out infinite}
@keyframes halo{50%{opacity:1}}
@media (prefers-reduced-motion:reduce){
*{animation:none!important}
.pkt,.scan,.ping,.st-create,.halo,.cpglow{display:none}
}
`;
