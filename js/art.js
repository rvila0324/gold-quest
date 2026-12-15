// 12×12 pixel sprites drawn on canvas. One letter per pixel, "." is empty.
export const P = {
  k: "#14122c", w: "#fff", g: "#6fcf5f", G: "#3f8f3a", r: "#ff6f7d", R: "#b8374a", y: "#ffcb47",
  b: "#8a5a2b", t: "#4fd6c0", s: "#ffd7b0", p: "#8f7bf0", h: "#c9c9d9", o: "#ff9a3c",
};

export const ART = {
  hero: [
    "....kkkk....", "...kyyyyk...", "..kyyyyyyk..", "..kssssssk..", "..kskssksk..", "...kssssk...",
    "..kkttttkk..", ".kskttttksk.", ".ks.kyyk.ks.", "....kttk....", "...kbk.kbk..", "...kk...kk..",
  ],
  mimic: [
    "............", "..kkkkkkkk..", ".kbbbbbbbbk.", ".kbyyyyyybk.", ".kwkwkwkwkk.", ".kkrrrrrrkk.",
    ".kkwkwkwkwk.", ".kbbbyybbbk.", ".kbbbyybbbk.", ".kbbbbbbbbk.", ".kkkkkkkkkk.", "............",
  ],
  goblin: [
    "............", "k..kkkkkk..k", "kgkggggggkgk", ".kgggggggggk", "..kgrgggrgk.", "..kgggggggk.",
    "..kgkwkwkgk.", "...kgggggk..", "..kbbbbbbbk.", ".kgkbbbbbkgk", "...kgk.kgk..", "...kk...kk..",
  ],
  slime: [
    "............", "............", "....kkkk....", "..kkttttkk..", ".kttwttttttk", ".ktwtttttttk",
    "kttkttttkttk", "kttkttttkttk", "ktttttkktttk", "kttttttttttk", ".kkkkkkkkkk.", "............",
  ],
  ghost: [
    "....kkkk....", "..kkppppkk..", ".kppppppppk.", ".kpkkppkkpk.", ".kpkwppkwpk.", ".kppppppppk.",
    ".kpppkkpppk.", ".kppppppppk.", ".kppppppppk.", ".kppppppppk.", ".kpkpkkpkpk.", ".k.k.kk.k.k.",
  ],
  imp: [
    "............", "..k......k..", ".kRk....kRk.", ".kRRkkkkRRk.", "..kRRRRRRk..", "..kRwRRwRk..",
    "..kRkRRkRk..", "...kRyyRk...", "..kkRRRRkk..", ".kokkRRkkok.", ".kook..kook.", "..kk....kk..",
  ],
  moth: [
    "............", "..k......k..", "...k....k...", ".kkkk..kkkk.", "kppppkkppppk", "kpyppkkppypk",
    "kppppkkppppk", ".kpppkkpppk.", "..kkkkkkkk..", "...kpkkpk...", "....k..k....", "............",
  ],
  dummy: [
    "....kkkk....", "...kyyyyk...", "...kykkyk...", "...kyyyyk...", "....kbbk....", "kkkkkbbkkkkk",
    "kbbbbrrbbbbk", "kkkkkbbkkkkk", "....kbbk....", "....kbbk....", "...kbbbbk...", "..kkkkkkkk..",
  ],
  dragon: [
    "..y......y..", "..ky....yk..", "..kkkkkkkk..", ".krrrrrrrrk.", "krrykrrykrrk", "krrkkrrkkrrk",
    ".krrrrrrrrk.", "R.krwrrwrk.R", "RRkkyyyykkRR", "R.kryyyyrk.R", "..krk..krk..", "..kk....kk..",
  ],
};

// Gear drawn over the hero, as [x, y, colour] pixels.
const GEAR_PX = {
  cape: [[2, 9, "R"], [9, 9, "R"], [2, 10, "R"], [9, 10, "R"], [1, 9, "R"], [10, 9, "R"]],
  sword: [[11, 3, "w"], [11, 4, "w"], [11, 5, "w"], [11, 6, "w"], [11, 7, "w"], [10, 8, "y"], [11, 8, "b"], [11, 9, "b"]],
  shield: [[0, 6, "k"], [1, 6, "k"], [0, 7, "y"], [1, 7, "o"], [0, 8, "y"], [1, 8, "o"], [0, 9, "k"], [1, 9, "k"]],
  helmet: [[4, 0, "h"], [5, 0, "h"], [6, 0, "h"], [7, 0, "h"], [3, 1, "h"], [4, 1, "h"], [5, 1, "w"], [6, 1, "h"], [7, 1, "h"], [8, 1, "h"]],
  crown: [[3, 0, "y"], [5, 0, "y"], [6, 0, "r"], [8, 0, "y"], [4, 0, "k"], [7, 0, "k"]],
};

export function draw(c, name, gear = []) {
  const x = c.getContext("2d");
  x.clearRect(0, 0, 12, 12);
  const pal = gear.includes("armour") ? { ...P, t: P.y, y: P.o } : P;
  ART[name].forEach((row, j) => [...row].forEach((ch, i) => {
    if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1); }
  }));
  for (const g of ["cape", "sword", "shield", "helmet", "crown"]) {
    if (!gear.includes(g)) continue;
    for (const [i, j, ch] of GEAR_PX[g]) { x.fillStyle = P[ch]; x.fillRect(i, j, 1, 1); }
  }
}

/** A pixel sprite for a character, wrapped in a span.art. `cls` adds animation classes. */
export function art(name, gear = [], cls = "") {
  const wrap = document.createElement("span");
  wrap.className = ("art " + cls).trim();
  wrap.setAttribute("aria-hidden", "true");
  const c = document.createElement("canvas");
  c.width = c.height = 12;
  draw(c, ART[name] ? name : "hero", gear);
  wrap.append(c);
  return wrap;
}
export const ARTS = Object.keys(ART);
