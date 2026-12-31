// The courtyard of a mosque at dusk: arches, star tiles, a fountain. For calm, purity, gathering, beginnings.
import * as k from "../kit3d.js"; const { at } = k;
export default { cam: [-.16, .16, .3, .9], make(S, A) {
  S.add(k.backdrop(k.sky([[0, "#0d2f3f"], [.45, "#2c6a70"], [.7, "#e8a467"], [1, "#f6d29a"]], { stars: 60, clouds: 5 })), k.ambient(0xa9d0d0, 0x6b5030, 1.5), k.sun(0xffc684, 2.6, -16, 20, 16), k.point(0xffb75c, 60, 0, 6, -12));
  const wall = k.stone(0xe6d3ad, 1, 1); S.add(k.floor(60, 60, k.zellige(0x1c5a46, 0xefe3c8, 0xb98f45, 15, 15), -14)); const back = k.arcade(5, 4.4, 9, { wallMat: wall, wall: 13 }); S.add(at(back, 0, 0, -16));
  for (const s of [-1, 1]) S.add(at(k.arcade(4, 4.4, 9, { wallMat: wall, wall: 13 }), s * 12.5, 0, -5, -s * k.PI / 2)); S.add(at(k.box(46, .8, 3, 0xe6d3ad), 0, 13.3, -15.6), at(k.plane(46, 13, 0x5d4a33), 0, 6.5, -21), at(k.minaret(34, wall), 9.5, 0, -32), at(k.dome(6, 0x1c5a46), -6, 15, -30));
  for (const x of [-12, -6, 0, 6, 12]) S.add(k.lantern(A, x, 9, -18.5, .8, 13), k.point(0xffa94d, 14, x, 6.5, -18.5, 12));
  S.add(at(k.cyl(3.6, .8, 0xefe3c8, 3.6, 8), 0, .4, -6), at(k.cyl(3.2, .1, k.L(0x2f8f8a, { emissive: 0x0f4a48 }), 3.2, 8), 0, .84, -6), at(k.cyl(.4, 2, 0xefe3c8), 0, 1.6, -6), at(k.cyl(.5, .4, 0xefe3c8, 1.5, 16), 0, 2.6, -6)); const drops = Array.from({ length: 26 }, (_, i) => { const m = at(new k.THREE.Mesh(new k.THREE.SphereGeometry(.07, 8, 6), k.glow(0xd6f5ee)), 0, 0, 0); S.add(m); return [m, i / 26, (i * 2.4) % 6.3]; }); A.push((t) => drops.forEach(([m, p, a]) => { const u = (t * .7 + p) % 1; m.position.set(Math.cos(a) * u * 1.9, 2.9 + u * 2.4 - u * u * 4.4, -6 + Math.sin(a) * u * 1.9); })); S.add(k.dust(A, 60, 12, 11, -14, 4));
} };
