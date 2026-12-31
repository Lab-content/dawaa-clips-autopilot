// Inside a mosque: columns, carpet, light falling from high windows. For prayer, humility, focus, silence.
import * as k from "../kit3d.js"; const { at } = k;
export default { cam: [.14, -.12, -.6, .2], make(S, A) {
  S.background = new k.THREE.Color(0x14100a); S.fog = new k.THREE.Fog(0x241a0e, 26, 74); S.add(k.ambient(0xf3dfb4, 0x4a2f1a, 1.2), k.sun(0xffdf9c, 1.8, 22, 30, 6));
  const w = k.plaster(0xeadbb8, 2, 2), t = 0xb98f45; S.add(k.floor(50, 90, k.carpet(0x17493a, 0xc9a35b, 14, 20), -26)); for (const z of [-8, -18, -28, -38]) { S.add(at(k.arcade(3, 7.4, 13, { wallMat: w, wall: 30, gap: 1.7, trim: t }), 0, 0, z)); for (const x of [-13.8, -4.6, 4.6, 13.8]) S.add(at(k.column(9, 0xe4d3ab, .7), x, 0, z + 1.5)); for (const x of [-9, 0, 9]) S.add(k.lantern(A, x, 11.4, z + 5, 1.05, 30)); }
  S.add(at(k.plane(60, 24, w), 0, 12, -47), at(k.archPanel(6, 11, k.zellige(0x1c5a46, 0xefe3c8, 0xc9a35b, 3, 5)), 0, 0, -46.7), at(k.archTrim(6, 11, .7, t), 0, 0, -46.6), k.point(0xffc46b, 120, 0, 9, -42, 40), k.point(0xffb862, 60, 0, 10, -12, 30));
  for (const z of [-4, -13, -23]) S.add(k.beam(13, 20, z, 26, 3.2, -.62, 0xffe6ad, .15)); S.add(k.dust(A, 130, 12, 14, -30, 6)); for (const s of [-1, 1]) S.add(at(k.plane(90, 32, w), s * 16, 16, -26, -s * k.PI / 2));
} };
