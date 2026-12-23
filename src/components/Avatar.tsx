"use client";

import { useEffect, useRef } from "react";

export type Mood = "idle" | "wave" | "point" | "listen" | "think" | "talk" | "happy";

type Pose = {
  head: number; // tilt in degrees
  mouth: "smile" | "open" | "talk" | "hmm";
  brow?: number;
  browRight?: number;
  arm?: "wave" | "point" | "chin" | "ear";
  px?: number;
  py?: number;
  shut?: boolean;
  lock?: boolean; // eyes stay on px/py instead of following the pointer
};

const POSES: Record<Mood, Pose> = {
  idle: { head: 0, mouth: "smile" },
  wave: { head: 4, mouth: "open", brow: -5, arm: "wave", px: 2 },
  point: { head: -3, mouth: "smile", brow: -4, arm: "point", px: -6, py: -3, lock: true },
  listen: { head: 7, mouth: "smile", brow: -6, arm: "ear", px: 5, py: 1, lock: true },
  think: { head: -5, mouth: "hmm", brow: 1, browRight: -9, arm: "chin", px: 5, py: -5, lock: true },
  talk: { head: 1, mouth: "talk", brow: -2 },
  happy: { head: 3, mouth: "open", brow: -5, shut: true },
};

const on = (show: boolean) => (show ? "inline" : "none");

/** Sherif's illustrated double. `flip` mirrors him for the right-to-left page. */
export function Avatar({ mood, flip = false }: { mood: Mood; flip?: boolean }) {
  const head = useRef<SVGGElement>(null);
  const lidsOpen = useRef<SVGGElement>(null);
  const lidsShut = useRef<SVGGElement>(null);
  const pupils = useRef<SVGGElement>(null);
  const lips = useRef<SVGGElement>(null);
  const hand = useRef<SVGGElement>(null);
  const p = POSES[mood];

  // Breathing, blinking, waving, talking, and eyes that follow the pointer.
  // Drawn straight to the SVG each frame, so React doesn't re-render at 60fps.
  useEffect(() => {
    const pose = POSES[mood];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const look = { x: pose.px ?? 0, y: pose.py ?? 0 };
    const eyes = { ...look };
    let frame = 0;

    const onMove = (e: PointerEvent) => {
      if (!head.current || pose.lock) return;
      const box = head.current.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, dist / 160);
      look.x = (dx / dist) * 8 * reach * (flip ? -1 : 1);
      look.y = (dy / dist) * 5 * reach;
    };

    const tick = (ms: number) => {
      const t = ms / 1000;
      eyes.x += (look.x - eyes.x) * 0.14;
      eyes.y += (look.y - eyes.y) * 0.14;
      pupils.current?.setAttribute("transform", `translate(${eyes.x.toFixed(2)} ${eyes.y.toFixed(2)})`);
      const tilt = pose.head + eyes.x * 0.28 + Math.sin(t * 0.9) * 0.8;
      head.current?.setAttribute("transform", `translate(0 ${(Math.sin(t * 1.6) * 1.6).toFixed(2)}) rotate(${tilt.toFixed(2)} 257 390)`);
      const closed = !!pose.shut || t % 4.2 < 0.13;
      lidsOpen.current?.setAttribute("display", on(!closed));
      lidsShut.current?.setAttribute("display", on(closed));
      hand.current?.setAttribute("transform", `rotate(${(8 + Math.sin(t * 7) * 11).toFixed(1)} 0 90)`);
      const gap = 0.55 + 0.45 * Math.abs(Math.sin(t * 9) * Math.cos(t * 5.3));
      lips.current?.setAttribute("transform", `translate(0 ${(302 * (1 - gap)).toFixed(1)}) scale(1 ${gap.toFixed(2)})`);
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (!calm.matches) frame = requestAnimationFrame(tick);
    };
    start();
    window.addEventListener("pointermove", onMove);
    calm.addEventListener("change", start);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      calm.removeEventListener("change", start);
    };
  }, [mood, flip]);

  return (
    <svg viewBox="0 20 540 620" aria-hidden="true" className="avatar" data-flip={flip || undefined}>
      <path d="M52 620 C54 520 66 466 108 446 C146 428 186 420 208 404 L306 404 C328 420 368 428 406 446 C448 466 460 520 462 620Z" fill="#11142B" />
      <path d="M205 398 L257 478 L309 398 L318 414 L284 620 L230 620 L196 414Z" fill="#F4F6FF" />
      <path d="M205 398 L246 620 L228 620 L190 428Z" fill="#CBD3F2" />
      <path d="M240 444 L274 444 L281 466 L268 478 L246 478 L233 466Z" fill="#232A5C" />
      <path d="M246 478 L268 478 L284 620 L230 620Z" fill="#232A5C" />
      <path d="M242.5 508 L270 492 M239 540 L274.5 519 M235.5 572 L278 547 M232 604 L281 575" stroke="#4A55A0" strokeWidth="5" />
      <path d="M196 410 L172 432 L160 478 L178 486 L168 502 L226 620 L238 620 C222 540 206 478 196 410Z" fill="#20254C" />
      <path d="M318 410 L342 432 L354 478 L336 486 L346 502 L288 620 L276 620 C292 540 308 478 318 410Z" fill="#20254C" />
      <path d="M350 520 h15 v8 c0 7 -4 10 -7.5 12 c-3.5 -2 -7.5 -5 -7.5 -12z" fill="#11142B" stroke="#C9D1EE" strokeWidth="2.5" />
      <path d="M209 330 L209 398 C222 424 244 444 257 450 C270 444 292 424 306 398 L306 330Z" fill="#E5A07C" />
      <path d="M209 340 L306 340 L306 366 C286 392 232 392 209 380Z" fill="#C67F5E" />
      <path d="M207 374 L195 392 L200 430 L236 466 L257 450 C238 434 216 406 207 374Z" fill="#fff" />
      <path d="M308 374 L320 392 L315 430 L279 466 L257 450 C277 434 299 406 308 374Z" fill="#fff" />
      <path d="M195 392 L200 430 L236 466 M320 392 L315 430 L279 466" fill="none" stroke="#CBD3F2" strokeWidth="3" strokeLinejoin="round" />
      <g ref={head} transform={`rotate(${p.head} 257 390)`}>
        <path d="M178 252 C164 236 147 246 149 272 C151 300 166 322 186 312Z" fill="#DE9370" />
        <path d="M334 246 C348 230 366 240 363 268 C361 294 348 314 328 308Z" fill="#EFAE8B" />
        <path d="M170 264 C159 260 158 278 165 291 M343 257 C354 252 355 271 349 285" fill="none" stroke="#B56C4C" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M172 190 C171 230 173 262 180 292 C186 318 200 338 219 351 C231 359 244 363 257 363 C272 363 286 358 299 349 C318 336 330 318 334 294 C339 262 339 226 337 184 C330 100 180 100 172 190Z" fill="#F3B592" />
        <path d="M172 190 C171 230 173 262 180 292 C186 318 200 338 219 351 C231 359 244 363 257 363 C272 363 286 358 299 349 C310 341 319 331 325 320 C304 346 262 352 234 334 C204 314 197 272 196 226 C195 190 200 160 214 136 C190 140 173 160 172 190Z" fill="#E29C78" />
        <path d="M249 222 C247 246 238 257 236 268 C235 277 242 281 250 279.5 C253 262 256 244 257 222Z" fill="#E29C78" />
        <path d="M236 267 C234 278 243 282 250 280 C254 283.5 263 283.5 267 280 C274 282 282 277 279 267" fill="none" stroke="#B9704F" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <g ref={lidsOpen} display={on(!p.shut)}>
          <path d="M194 233 C202 215 232 212 245 234 C232 248 206 249 194 233Z" fill="#fff" />
          <path d="M270 232 C282 210 312 212 322 230 C310 246 284 247 270 232Z" fill="#fff" />
          <g ref={pupils} transform={`translate(${p.px ?? 0} ${p.py ?? 0})`}>
            <circle cx="220" cy="231" r="12.5" fill="#3A1F14" />
            <circle cx="220" cy="231" r="6.5" fill="#120808" />
            <circle cx="224.5" cy="226" r="3.8" fill="#fff" />
            <circle cx="296" cy="229" r="12.5" fill="#3A1F14" />
            <circle cx="296" cy="229" r="6.5" fill="#120808" />
            <circle cx="300.5" cy="224" r="3.8" fill="#fff" />
          </g>
          <path d="M191 235 C200 213 234 209 247 236 M268 234 C281 207 315 209 324 232" fill="none" stroke="#1A0F0E" strokeWidth="5.5" strokeLinecap="round" />
        </g>
        <g ref={lidsShut} display={on(!!p.shut)}>
          <path d="M194 238 C204 220 232 220 243 238 M273 236 C284 218 312 218 321 235" fill="none" stroke="#1A0F0E" strokeWidth="6" strokeLinecap="round" />
        </g>
        <path transform={`translate(0 ${p.brow ?? 0})`} d="M182 222 C189 202 206 194 222 195 C234 196 242 200 246 205 L243 214 C230 207 212 206 201 211 C194 214 188 219 182 222Z" fill="#17131C" />
        <path transform={`translate(0 ${p.browRight ?? p.brow ?? 0})`} d="M332 219 C326 200 310 190 294 191 C282 192 274 197 270 203 L273 212 C285 205 302 202 313 207 C320 210 326 215 332 219Z" fill="#17131C" />
        <g display={on(p.mouth === "smile")}>
          <path d="M228 303 C243 319 275 320 292 299" fill="none" stroke="#8E4336" strokeWidth="5" strokeLinecap="round" />
          <path d="M245 323 C254 328 268 328 277 322" fill="none" stroke="#D08A70" strokeWidth="4.5" strokeLinecap="round" />
        </g>
        <g display={on(p.mouth === "open")}>
          <path d="M226 299 C243 304 276 304 294 296 C294 322 278 334 260 334 C242 334 228 322 226 299Z" fill="#5E1F20" />
          <path d="M230 300 C246 305 274 304 291 297 L290 306 C274 312 246 312 231 308Z" fill="#fff" />
          <path d="M240 325 C250 316 270 316 280 324 C274 331 267 334 260 334 C252 334 245 331 240 325Z" fill="#E0736A" />
        </g>
        <g display={on(p.mouth === "hmm")}>
          <path d="M236 308 C248 304 266 306 282 300" fill="none" stroke="#8E4336" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g ref={lips} display={on(p.mouth === "talk")}>
          <path d="M238 302 C248 299 272 298 282 300 C283 316 274 325 260 325 C247 325 238 316 238 302Z" fill="#5E1F20" />
          <path d="M241 303 C250 300 270 299 280 301 L279 306 C268 308 252 308 242 308Z" fill="#fff" />
        </g>
        <path d="M180 262 C172 246 174 218 176 200 C182 180 194 170 201 154 C210 140 224 146 236 140 C248 134 262 142 272 141 C286 140 294 152 304 158 C316 164 326 174 332 186 C338 206 338 232 336 256 C346 250 354 238 358 214 C366 196 366 170 359 156 C364 134 354 112 340 104 C340 80 320 62 300 62 C286 42 254 40 238 50 C218 42 194 56 188 74 C168 76 152 94 154 110 C138 118 132 136 140 152 C134 168 141 186 148 194 C146 216 154 236 162 246 C166 256 174 262 180 262Z" fill="#15131F" />
        <g fill="none" stroke="#3D3C5A" strokeWidth="6" strokeLinecap="round">
          <path d="M192 100 C202 82 226 78 240 91" />
          <path d="M252 73 C270 62 293 70 300 88" />
          <path d="M166 140 C168 124 184 114 198 122" />
          <path d="M308 102 C325 102 338 117 336 134" />
          <path d="M262 112 C277 103 293 109 300 122" />
          <path d="M212 124 C222 113 238 112 248 119" />
          <path d="M345 160 C351 173 349 190 345 201" />
          <path d="M156 172 C154 187 158 201 163 209" />
        </g>
      </g>
      <g display={on(p.arm === "wave")} transform="translate(452 372)">
        <g ref={hand} transform="rotate(10)">
          <path d="M-6 270 L4 48" stroke="#11142B" strokeWidth="70" strokeLinecap="butt" fill="none" />
          <path d="M4 52 L5 28" stroke="#F4F6FF" strokeWidth="56" fill="none" />
          <path d="M5 40 L6 4" stroke="#E5A07C" strokeWidth="38" fill="none" />
          <g stroke="#F3B592" strokeWidth="17" strokeLinecap="round" fill="none">
            <path d="M-10 -18 L-22 -66" />
            <path d="M4 -22 L1 -78" />
            <path d="M18 -20 L23 -74" />
            <path d="M31 -10 L43 -56" />
            <path d="M-12 8 L-38 -16" />
          </g>
          <rect x="-19" y="-30" width="58" height="58" rx="22" fill="#F3B592" />
          <path d="M-6 6 C4 -4 20 -4 28 4" stroke="#D88F6C" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      </g>
      <g display={on(p.arm === "point")} transform="translate(78 392) rotate(-10)">
        <path d="M4 270 L2 48" stroke="#11142B" strokeWidth="70" fill="none" />
        <path d="M2 52 L3 28" stroke="#F4F6FF" strokeWidth="56" fill="none" />
        <path d="M3 40 L3 4" stroke="#E5A07C" strokeWidth="38" fill="none" />
        <path d="M-12 -14 L-14 -76" stroke="#F3B592" strokeWidth="18" strokeLinecap="round" fill="none" />
        <rect x="-24" y="-30" width="56" height="58" rx="20" fill="#F3B592" />
        <g stroke="#D88F6C" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M0 -26 V-6" />
          <path d="M14 -26 V-6" />
        </g>
        <path d="M-18 14 C-4 4 6 4 16 6" stroke="#E5A07C" strokeWidth="15" strokeLinecap="round" fill="none" />
      </g>
      <g display={on(p.arm === "chin")} transform="translate(182 418) rotate(14)">
        <path d="M4 270 L2 48" stroke="#11142B" strokeWidth="70" fill="none" />
        <path d="M2 52 L3 28" stroke="#F4F6FF" strokeWidth="56" fill="none" />
        <path d="M3 40 L3 4" stroke="#E5A07C" strokeWidth="38" fill="none" />
        <path d="M-12 -14 L-14 -76" stroke="#F3B592" strokeWidth="18" strokeLinecap="round" fill="none" />
        <rect x="-24" y="-30" width="56" height="58" rx="20" fill="#F3B592" />
        <g stroke="#D88F6C" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M0 -26 V-6" />
          <path d="M14 -26 V-6" />
        </g>
        <path d="M-18 14 C-4 4 6 4 16 6" stroke="#E5A07C" strokeWidth="15" strokeLinecap="round" fill="none" />
      </g>
      <g display={on(p.arm === "ear")} transform="translate(404 292) rotate(-16)">
        <circle cx="0" cy="200" r="35" fill="#11142B" />
        <path d="M0 200 L4 48" stroke="#11142B" strokeWidth="70" strokeLinecap="butt" fill="none" />
        <path d="M4 52 L5 28" stroke="#F4F6FF" strokeWidth="56" fill="none" />
        <path d="M5 40 L6 4" stroke="#E5A07C" strokeWidth="38" fill="none" />
        <g stroke="#F3B592" strokeWidth="17" strokeLinecap="round" fill="none">
          <path d="M-10 -18 L-22 -66" />
          <path d="M4 -22 L1 -78" />
          <path d="M18 -20 L23 -74" />
          <path d="M31 -10 L43 -56" />
          <path d="M-12 8 L-38 -16" />
        </g>
        <rect x="-19" y="-30" width="58" height="58" rx="22" fill="#F3B592" />
        <path d="M-6 6 C4 -4 20 -4 28 4" stroke="#D88F6C" strokeWidth="4" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}
