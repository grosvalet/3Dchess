import * as THREE from 'three';
import type { Color, PieceSymbol } from 'chess.js';

export interface BrickPart {
  mesh: THREE.Mesh;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
  outDir: THREE.Vector3;
  phase: number;
}

export interface DressPanelPart {
  pivot: THREE.Group;
  angle: number;
  baseTilt: number;
}

export interface PieceRig {
  root: THREE.Group;
  visualGroup: THREE.Group;
  pieceType: PieceSymbol;
  color: Color;
  // Piece-specific animated sub-parts
  horsePivot?: THREE.Group;
  bricks?: BrickPart[];
  bishopHead?: THREE.Group;
  bishopArm?: THREE.Group;
  kingCrown?: THREE.Group;
  queenDressPanels?: DressPanelPart[];
  queenSash?: THREE.Group;
  pawnBody?: THREE.Group;
}

export interface SharedPieceMaterials {
  whiteBody: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  whiteFelt: THREE.MeshStandardMaterial;
  whiteSilk: THREE.MeshStandardMaterial;
  whiteStone: THREE.MeshStandardMaterial;
  blackBody: THREE.MeshStandardMaterial;
  blackTrim: THREE.MeshStandardMaterial;
  blackFelt: THREE.MeshStandardMaterial;
  blackSilk: THREE.MeshStandardMaterial;
  blackStone: THREE.MeshStandardMaterial;
  rubyAccent: THREE.MeshStandardMaterial;
  hitProxy: THREE.MeshBasicMaterial;
}

export function createSharedPieceMaterials(): SharedPieceMaterials {
  return {
    whiteBody: new THREE.MeshStandardMaterial({
      color: 0xf4ede1,
      roughness: 0.24,
      metalness: 0.06,
    }),
    whiteTrim: new THREE.MeshStandardMaterial({
      color: 0xd9b366,
      roughness: 0.22,
      metalness: 0.88,
    }),
    whiteFelt: new THREE.MeshStandardMaterial({
      color: 0x1e4a3b,
      roughness: 0.94,
      metalness: 0.0,
    }),
    whiteSilk: new THREE.MeshStandardMaterial({
      color: 0xece0cb,
      roughness: 0.56,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
    whiteStone: new THREE.MeshStandardMaterial({
      color: 0xe6dfd2,
      roughness: 0.62,
      metalness: 0.04,
    }),
    blackBody: new THREE.MeshStandardMaterial({
      color: 0x202530,
      roughness: 0.22,
      metalness: 0.14,
    }),
    blackTrim: new THREE.MeshStandardMaterial({
      color: 0xc59a50,
      roughness: 0.24,
      metalness: 0.86,
    }),
    blackFelt: new THREE.MeshStandardMaterial({
      color: 0x6b1f29,
      roughness: 0.94,
      metalness: 0.0,
    }),
    blackSilk: new THREE.MeshStandardMaterial({
      color: 0x2f2638,
      roughness: 0.52,
      metalness: 0.16,
      side: THREE.DoubleSide,
    }),
    blackStone: new THREE.MeshStandardMaterial({
      color: 0x2e3442,
      roughness: 0.68,
      metalness: 0.08,
    }),
    rubyAccent: new THREE.MeshStandardMaterial({
      color: 0xa81d33,
      roughness: 0.18,
      metalness: 0.35,
    }),
    hitProxy: new THREE.MeshBasicMaterial({
      visible: false,
    }),
  };
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.material && (mesh.material as THREE.Material).visible !== false) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    }
  });
}

function buildSteppedBase(
  radius: number,
  bodyMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  feltMat: THREE.MeshStandardMaterial
): THREE.Group {
  const base = new THREE.Group();

  const felt = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.01, radius * 1.02, 0.035, 28),
    feltMat
  );
  felt.position.y = 0.0175;
  base.add(felt);

  const pts = [
    new THREE.Vector2(0.0, 0.035),
    new THREE.Vector2(radius, 0.035),
    new THREE.Vector2(radius * 0.96, 0.12),
    new THREE.Vector2(radius * 0.82, 0.17),
    new THREE.Vector2(radius * 0.72, 0.24),
    new THREE.Vector2(0.0, 0.24),
  ];
  const plinth = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), bodyMat);
  base.add(plinth);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.84, 0.022, 10, 28),
    trimMat
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.16;
  base.add(ring);

  return base;
}

function createPawn(
  color: Color,
  mats: SharedPieceMaterials,
  root: THREE.Group,
  visual: THREE.Group
): PieceRig {
  const bodyMat = color === 'w' ? mats.whiteBody : mats.blackBody;
  const trimMat = color === 'w' ? mats.whiteTrim : mats.blackTrim;
  const feltMat = color === 'w' ? mats.whiteFelt : mats.blackFelt;

  const pawnBody = new THREE.Group();
  pawnBody.add(buildSteppedBase(0.32, bodyMat, trimMat, feltMat));

  // Turned soldier torso
  const torsoPts = [
    new THREE.Vector2(0.22, 0.23),
    new THREE.Vector2(0.18, 0.36),
    new THREE.Vector2(0.14, 0.56),
    new THREE.Vector2(0.2, 0.68),
    new THREE.Vector2(0.13, 0.74),
    new THREE.Vector2(0.0, 0.74),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 24), bodyMat);
  pawnBody.add(torso);

  // Soldier belt collar
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.17, 0.028, 10, 24),
    trimMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.67;
  pawnBody.add(collar);

  // Soldier helmet dome
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 18), bodyMat);
  head.position.y = 0.87;
  pawnBody.add(head);

  // Helmet brim + crest
  const brim = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.022, 8, 24),
    trimMat
  );
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.86;
  pawnBody.add(brim);

  const crest = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.14, 0.24),
    trimMat
  );
  crest.position.set(0, 1.03, 0);
  pawnBody.add(crest);

  // Small soldier shield on front
  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.08, 0.035, 6),
    trimMat
  );
  shield.rotation.x = Math.PI / 2;
  shield.position.set(0, 0.49, 0.17);
  pawnBody.add(shield);

  visual.add(pawnBody);
  return { root, visualGroup: visual, pieceType: 'p', color, pawnBody };
}

function createKnight(
  color: Color,
  mats: SharedPieceMaterials,
  root: THREE.Group,
  visual: THREE.Group
): PieceRig {
  const bodyMat = color === 'w' ? mats.whiteBody : mats.blackBody;
  const trimMat = color === 'w' ? mats.whiteTrim : mats.blackTrim;
  const feltMat = color === 'w' ? mats.whiteFelt : mats.blackFelt;

  visual.add(buildSteppedBase(0.36, bodyMat, trimMat, feltMat));

  // Pivoted near hind quarters so horse rears up dramatically ("se cabre")
  const horsePivot = new THREE.Group();
  horsePivot.position.set(0, 0.22, -0.1);

  // Sculpted horse profile extruded with smooth bevels
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, 0.0);
  shape.lineTo(0.24, 0.0);
  shape.quadraticCurveTo(0.22, 0.22, 0.15, 0.42);
  shape.quadraticCurveTo(0.28, 0.54, 0.34, 0.64); // chest -> muzzle lower
  shape.lineTo(0.37, 0.73); // nose tip
  shape.lineTo(0.29, 0.84); // bridge of snout
  shape.lineTo(0.15, 0.96); // forehead
  shape.lineTo(0.07, 1.13); // ear tip
  shape.lineTo(-0.02, 0.98); // behind ear
  shape.quadraticCurveTo(-0.24, 0.82, -0.28, 0.44); // arched mane back
  shape.quadraticCurveTo(-0.27, 0.18, -0.22, 0.0);

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.038,
    bevelSegments: 4,
    curveSegments: 14,
  });
  extrudeGeo.center();
  // Rotate so horse faces +Z (White faces -Z, handled on root rotation)
  extrudeGeo.rotateY(-Math.PI / 2);

  const horseBody = new THREE.Mesh(extrudeGeo, bodyMat);
  horseBody.position.set(0, 0.56, 0.08);
  horsePivot.add(horseBody);

  // Sculpted golden mane crest along neck
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const lock = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.13, 0.13),
      trimMat
    );
    lock.position.set(0, 0.34 + t * 0.55, -0.16 + Math.sin(t * 1.4) * 0.04);
    lock.rotation.x = -0.35 + t * 0.3;
    horsePivot.add(lock);
  }

  // Twin pointed ears
  [-0.075, 0.075].forEach((x) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 8), bodyMat);
    ear.position.set(x, 1.07, 0.05);
    ear.rotation.z = x > 0 ? -0.14 : 0.14;
    ear.rotation.x = 0.18;
    horsePivot.add(ear);
  });

  // Royal bridle & neck collar
  const bridle = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.018, 8, 20),
    trimMat
  );
  bridle.position.set(0, 0.72, 0.31);
  bridle.rotation.x = 0.55;
  horsePivot.add(bridle);

  const neckCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.025, 8, 24),
    trimMat
  );
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.set(0, 0.08, 0.09);
  horsePivot.add(neckCollar);

  visual.add(horsePivot);
  return { root, visualGroup: visual, pieceType: 'n', color, horsePivot };
}

function createRook(
  color: Color,
  mats: SharedPieceMaterials,
  root: THREE.Group,
  visual: THREE.Group
): PieceRig {
  const bodyMat = color === 'w' ? mats.whiteBody : mats.blackBody;
  const stoneMat = color === 'w' ? mats.whiteStone : mats.blackStone;
  const trimMat = color === 'w' ? mats.whiteTrim : mats.blackTrim;
  const feltMat = color === 'w' ? mats.whiteFelt : mats.blackFelt;

  visual.add(buildSteppedBase(0.36, bodyMat, trimMat, feltMat));

  // Tapered masonry castle tower shaft
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.68, 24),
    stoneMat
  );
  shaft.position.y = 0.57;
  visual.add(shaft);

  // Decorative stone mortar bands
  [0.42, 0.72].forEach((y) => {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(y > 0.6 ? 0.24 : 0.265, 0.02, 8, 24),
      trimMat
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    visual.add(band);
  });

  // Crown corbel ledge
  const ledge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.23, 0.14, 24),
    bodyMat
  );
  ledge.position.y = 0.96;
  visual.add(ledge);

  // 6 individual animatable stone bricks (4 crenellations + 2 masonry wall blocks)
  // They shift out, rattle, and snap cleanly back into place on touch/move!
  const bricks: BrickPart[] = [];

  const merlonCount = 5;
  for (let i = 0; i < merlonCount; i++) {
    const angle = (i / merlonCount) * Math.PI * 2;
    const r = 0.225;
    const merlon = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.17, 0.11),
      i % 2 === 0 ? bodyMat : stoneMat
    );
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    merlon.position.set(x, 1.11, z);
    merlon.rotation.y = -angle + Math.PI / 2;
    visual.add(merlon);

    bricks.push({
      mesh: merlon,
      restPos: merlon.position.clone(),
      restRot: merlon.rotation.clone(),
      outDir: new THREE.Vector3(Math.cos(angle), 0.7, Math.sin(angle)).normalize(),
      phase: i * 0.9,
    });
  }

  // 3 protruding masonry wall bricks around the mid-tower
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    const r = 0.235;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.1, 0.09),
      stoneMat
    );
    const y = 0.52 + (i % 2) * 0.13;
    block.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    block.rotation.y = -angle + Math.PI / 2;
    visual.add(block);

    bricks.push({
      mesh: block,
      restPos: block.position.clone(),
      restRot: block.rotation.clone(),
      outDir: new THREE.Vector3(Math.cos(angle), 0.15, Math.sin(angle)).normalize(),
      phase: i * 1.4 + 0.4,
    });
  }

  return { root, visualGroup: visual, pieceType: 'r', color, bricks };
}

function createBishop(
  color: Color,
  mats: SharedPieceMaterials,
  root: THREE.Group,
  visual: THREE.Group
): PieceRig {
  const bodyMat = color === 'w' ? mats.whiteBody : mats.blackBody;
  const trimMat = color === 'w' ? mats.whiteTrim : mats.blackTrim;
  const feltMat = color === 'w' ? mats.whiteFelt : mats.blackFelt;

  visual.add(buildSteppedBase(0.35, bodyMat, trimMat, feltMat));

  // Turned bishop / French "Fou" body
  const bodyPts = [
    new THREE.Vector2(0.24, 0.23),
    new THREE.Vector2(0.18, 0.45),
    new THREE.Vector2(0.13, 0.72),
    new THREE.Vector2(0.19, 0.84),
    new THREE.Vector2(0.12, 0.9),
    new THREE.Vector2(0.0, 0.9),
  ];
  visual.add(new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 24), bodyMat));

  // Scalloped jester collar + tiny golden bells
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.032, 10, 24),
    trimMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.85;
  visual.add(collar);

  // Articulated comical head group (French Fou mitre + twin jester horns with bells)
  const bishopHead = new THREE.Group();
  bishopHead.position.set(0, 0.9, 0);

  const mitre = new THREE.Mesh(
    new THREE.SphereGeometry(0.175, 22, 18),
    bodyMat
  );
  mitre.scale.set(0.92, 1.32, 0.92);
  mitre.position.y = 0.21;
  bishopHead.add(mitre);

  // Twin curved jester cap prongs with golden bells on the tips
  [-1, 1].forEach((side) => {
    const prong = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.26, 12),
      trimMat
    );
    prong.position.set(side * 0.14, 0.38, 0);
    prong.rotation.z = -side * 0.68;
    bishopHead.add(prong);

    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 12, 12),
      mats.rubyAccent
    );
    bell.position.set(side * 0.24, 0.46, 0);
    bishopHead.add(bell);
  });

  // Top finial orb
  const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), trimMat);
  topOrb.position.y = 0.46;
  bishopHead.add(topOrb);

  visual.add(bishopHead);

  // Articulated slapping arm (pivots at shoulder to playfully slap its own head!)
  const bishopArm = new THREE.Group();
  bishopArm.position.set(0.16, 0.8, 0.04);

  const armShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.032, 0.34, 10),
    trimMat
  );
  armShaft.position.set(0.05, 0.12, 0.02);
  armShaft.rotation.z = -0.35;
  bishopArm.add(armShaft);

  const slapHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 12, 12),
    bodyMat
  );
  slapHand.position.set(0.11, 0.28, 0.03);
  bishopArm.add(slapHand);

  // Rest pose slightly tucked down by side
  bishopArm.rotation.z = -0.85;
  visual.add(bishopArm);

  return {
    root,
    visualGroup: visual,
    pieceType: 'b',
    color,
    bishopHead,
    bishopArm,
  };
}

function createKing(
  color: Color,
  mats: SharedPieceMaterials,
  root: THREE.Group,
  visual: THREE.Group
): PieceRig {
  const bodyMat = color === 'w' ? mats.whiteBody : mats.blackBody;
  const trimMat = color === 'w' ? mats.whiteTrim : mats.blackTrim;
  const feltMat = color === 'w' ? mats.whiteFelt : mats.blackFelt;

  visual.add(buildSteppedBase(0.4, bodyMat, trimMat, feltMat));

  // Broad sovereign torso
  const bodyPts = [
    new THREE.Vector2(0.28, 0.23),
    new THREE.Vector2(0.22, 0.48),
    new THREE.Vector2(0.16, 0.82),
    new THREE.Vector2(0.24, 0.98),
    new THREE.Vector2(0.18, 1.12),
    new THREE.Vector2(0.22, 1.24),
    new THREE.Vector2(0.0, 1.24),
  ];
  visual.add(new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 28), bodyMat));

  // Regal mantle rings
  const mantle = new THREE.Mesh(
    new THREE.TorusGeometry(0.235, 0.034, 10, 28),
    trimMat
  );
  mantle.rotation.x = Math.PI / 2;
  mantle.position.y = 0.98;
  visual.add(mantle);

  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.215, 0.025, 10, 28),
    trimMat
  );
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.56;
  visual.add(belt);

  // Separate articulated golden crown group ("sa couronne bouge")
  const kingCrown = new THREE.Group();
  kingCrown.position.set(0, 1.23, 0);

  // Crown base band
  const crownBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.19, 0.14, 24, 1, false),
    trimMat
  );
  crownBand.position.y = 0.07;
  kingCrown.add(crownBand);

  // Crimson velvet inner crown cap
  const velvetCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mats.rubyAccent
  );
  velvetCap.position.y = 0.11;
  kingCrown.add(velvetCap);

  // 6 royal crown spikes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.042, 0.15, 6),
      trimMat
    );
    spike.position.set(Math.cos(a) * 0.195, 0.19, Math.sin(a) * 0.195);
    spike.rotation.z = -Math.cos(a) * 0.2;
    spike.rotation.x = Math.sin(a) * 0.2;
    kingCrown.add(spike);
  }

  // Sovereign cross finial
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.055), trimMat);
  crossV.position.y = 0.36;
  kingCrown.add(crossV);

  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.055), trimMat);
  crossH.position.y = 0.39;
  kingCrown.add(crossH);

  visual.add(kingCrown);

  return { root, visualGroup: visual, pieceType: 'k', color, kingCrown };
}

function createQueen(
  color: Color,
  mats: SharedPieceMaterials,
  root: THREE.Group,
  visual: THREE.Group
): PieceRig {
  const bodyMat = color === 'w' ? mats.whiteBody : mats.blackBody;
  const trimMat = color === 'w' ? mats.whiteTrim : mats.blackTrim;
  const feltMat = color === 'w' ? mats.whiteFelt : mats.blackFelt;
  const silkMat = color === 'w' ? mats.whiteSilk : mats.blackSilk;

  visual.add(buildSteppedBase(0.38, bodyMat, trimMat, feltMat));

  // Graceful inner pillar + slender hourglass bodice
  const bodicePts = [
    new THREE.Vector2(0.22, 0.23),
    new THREE.Vector2(0.15, 0.56),
    new THREE.Vector2(0.12, 0.78),
    new THREE.Vector2(0.18, 0.96),
    new THREE.Vector2(0.13, 1.08),
    new THREE.Vector2(0.17, 1.2),
    new THREE.Vector2(0.0, 1.2),
  ];
  visual.add(new THREE.Mesh(new THREE.LatheGeometry(bodicePts, 28), bodyMat));

  // Golden waist sash & necklace
  const waistRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.025, 10, 24),
    trimMat
  );
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.y = 0.74;
  visual.add(waistRing);

  const necklace = new THREE.Mesh(
    new THREE.TorusGeometry(0.175, 0.02, 10, 24),
    trimMat
  );
  necklace.rotation.x = Math.PI / 2;
  necklace.position.y = 1.02;
  visual.add(necklace);

  // Delicate royal tiara + pearl finial
  const tiaraBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.024, 10, 24),
    trimMat
  );
  tiaraBand.rotation.x = Math.PI / 2;
  tiaraBand.position.y = 1.22;
  visual.add(tiaraBand);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pearl = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 10, 10),
      trimMat
    );
    pearl.position.set(Math.cos(a) * 0.17, 1.29, Math.sin(a) * 0.17);
    visual.add(pearl);
  }

  const topGem = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 16, 14),
    mats.rubyAccent
  );
  topGem.position.y = 1.33;
  visual.add(topGem);

  // Articulated pleated silk gown panels ("sa robe se prend dans le vent")
  const queenDressPanels: DressPanelPart[] = [];
  const panelCount = 8;
  const panelShape = new THREE.Shape();
  panelShape.moveTo(-0.075, 0);
  panelShape.lineTo(0.075, 0);
  panelShape.lineTo(0.135, -0.54);
  panelShape.quadraticCurveTo(0, -0.59, -0.135, -0.54);
  panelShape.closePath();

  const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });

  for (let i = 0; i < panelCount; i++) {
    const angle = (i / panelCount) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(angle) * 0.125, 0.74, Math.sin(angle) * 0.125);
    pivot.rotation.y = -angle + Math.PI / 2;

    const panel = new THREE.Mesh(panelGeo, silkMat);
    const baseTilt = -0.26;
    panel.rotation.x = baseTilt;
    pivot.add(panel);
    visual.add(pivot);

    queenDressPanels.push({ pivot, angle, baseTilt });
  }

  // Flowing rear wind sash/ribbon
  const queenSash = new THREE.Group();
  queenSash.position.set(0, 0.94, -0.14);
  const sashMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.52, 0.022),
    trimMat
  );
  sashMesh.position.set(0, -0.26, -0.02);
  sashMesh.rotation.x = 0.24;
  queenSash.add(sashMesh);
  visual.add(queenSash);

  return {
    root,
    visualGroup: visual,
    pieceType: 'q',
    color,
    queenDressPanels,
    queenSash,
  };
}

export function createChessPiece(
  type: PieceSymbol,
  color: Color,
  mats: SharedPieceMaterials
): PieceRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  let rig: PieceRig;
  switch (type) {
    case 'p':
      rig = createPawn(color, mats, root, visual);
      break;
    case 'n':
      rig = createKnight(color, mats, root, visual);
      break;
    case 'r':
      rig = createRook(color, mats, root, visual);
      break;
    case 'b':
      rig = createBishop(color, mats, root, visual);
      break;
    case 'k':
      rig = createKing(color, mats, root, visual);
      break;
    case 'q':
      rig = createQueen(color, mats, root, visual);
      break;
  }

  // Orient White facing -Z (toward rank 8) and Black facing +Z (toward rank 1)
  visual.rotation.y = color === 'w' ? Math.PI : 0;

  enableShadows(visual);

  // Invisible simplified raycast cylinder proxy for snappy selection
  const hitHeight = type === 'k' ? 1.62 : type === 'q' ? 1.48 : type === 'p' ? 1.15 : 1.38;
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.42, hitHeight, 12),
    mats.hitProxy
  );
  hitProxy.position.y = hitHeight / 2;
  hitProxy.userData.isPieceProxy = true;
  root.add(hitProxy);

  return rig;
}

/**
 * Applies each piece's signature expressive 3D animation for progress `t` in [0..1].
 * When `t === 0` or `t >= 1`, restores every sub-part cleanly to its rest pose.
 */
export function applyPieceReactionPose(rig: PieceRig, t: number): void {
  const active = t > 0 && t < 1;
  const env = active ? Math.sin(t * Math.PI) : 0;

  // Reset base visual offsets
  rig.visualGroup.position.set(0, 0, 0);
  rig.visualGroup.rotation.x = 0;
  rig.visualGroup.rotation.z = 0;

  switch (rig.pieceType) {
    case 'p': {
      // Crisp soldierly marching steps ("pas net et soldatesque")
      if (active && rig.pawnBody) {
        const steps = Math.abs(Math.sin(t * Math.PI * 3));
        const salute = Math.sin(t * Math.PI * 3);
        rig.visualGroup.position.y = steps * 0.16 * env;
        rig.visualGroup.rotation.z = salute * 0.11 * env;
        rig.visualGroup.rotation.x = -0.14 * env;
      }
      break;
    }

    case 'n': {
      // Horse rears up dramatically ("se cabre") and shakes mane proudly
      if (rig.horsePivot) {
        if (active) {
          // Fast rise, proud hang-time, solid hoof landing
          const rearCurve =
            t < 0.25
              ? Math.sin((t / 0.25) * (Math.PI / 2))
              : t < 0.7
              ? 1 - Math.sin(((t - 0.25) / 0.45) * Math.PI) * 0.08
              : Math.cos(((t - 0.7) / 0.3) * (Math.PI / 2));
          const shake = Math.sin(t * Math.PI * 8) * 0.12 * rearCurve;
          rig.horsePivot.rotation.x = -0.68 * rearCurve;
          rig.horsePivot.rotation.z = shake;
          rig.horsePivot.position.y = 0.22 + rearCurve * 0.26;
        } else {
          rig.horsePivot.rotation.set(0, 0, 0);
          rig.horsePivot.position.set(0, 0.22, -0.1);
        }
      }
      break;
    }

    case 'r': {
      // Stone tower trembles; individual masonry bricks shift out and snap back cleanly!
      if (rig.bricks) {
        if (active) {
          // Expand quickly, hover & rattle, then clunk firmly back into place
          const expand =
            t < 0.35
              ? Math.sin((t / 0.35) * (Math.PI / 2))
              : t < 0.72
              ? 1
              : Math.cos(((t - 0.72) / 0.28) * (Math.PI / 2));
          rig.visualGroup.position.x = Math.sin(t * 48) * 0.025 * env;
          rig.visualGroup.position.z = Math.cos(t * 42) * 0.025 * env;

          for (const b of rig.bricks) {
            const dist = (0.14 + Math.sin(t * 24 + b.phase) * 0.03) * expand;
            b.mesh.position.set(
              b.restPos.x + b.outDir.x * dist,
              b.restPos.y + b.outDir.y * dist,
              b.restPos.z + b.outDir.z * dist
            );
            b.mesh.rotation.set(
              b.restRot.x + Math.sin(t * 16 + b.phase) * 0.22 * expand,
              b.restRot.y,
              b.restRot.z + Math.cos(t * 18 + b.phase) * 0.22 * expand
            );
          }
        } else {
          for (const b of rig.bricks) {
            b.mesh.position.copy(b.restPos);
            b.mesh.rotation.copy(b.restRot);
          }
        }
      }
      break;
    }

    case 'b': {
      // Goofy laugh while slapping its own head ("rire idiot et se tape la tête")
      if (rig.bishopHead && rig.bishopArm) {
        if (active) {
          // Two snappy head slaps + comical bobbling laughter
          const slapWave = Math.max(0, Math.sin(t * Math.PI * 4));
          const laughBobble = Math.sin(t * Math.PI * 10);
          rig.bishopArm.rotation.z = -0.85 + slapWave * 1.38;
          rig.bishopArm.rotation.x = slapWave * 0.32;
          rig.bishopHead.rotation.z = -slapWave * 0.24 + laughBobble * 0.16 * env;
          rig.bishopHead.rotation.x = Math.sin(t * Math.PI * 8) * 0.14 * env;
          rig.visualGroup.position.y = Math.abs(laughBobble) * 0.06 * env;
        } else {
          rig.bishopArm.rotation.set(0, 0, -0.85);
          rig.bishopHead.rotation.set(0, 0, 0);
        }
      }
      break;
    }

    case 'k': {
      // Deep muffled growl tremor + golden crown lifts, tilts, and settles ("sa couronne bouge")
      if (rig.kingCrown) {
        if (active) {
          // Low powerful rumble on body
          rig.visualGroup.position.x = Math.sin(t * 54) * 0.02 * env;
          // Crown pops up slightly, wobbles regally side-to-side, and settles
          const lift = Math.sin(t * Math.PI) * 0.18;
          rig.kingCrown.position.y = 1.23 + lift;
          rig.kingCrown.rotation.z = Math.sin(t * Math.PI * 5) * 0.28 * env;
          rig.kingCrown.rotation.x = Math.cos(t * Math.PI * 4) * 0.18 * env;
          rig.kingCrown.rotation.y = Math.sin(t * Math.PI * 2) * 0.35 * env;
        } else {
          rig.kingCrown.position.set(0, 1.23, 0);
          rig.kingCrown.rotation.set(0, 0, 0);
        }
      }
      break;
    }

    case 'q': {
      // Sensual graceful sway + dress panels & sash billow in the wind ("sa robe se prend dans le vent")
      if (rig.queenDressPanels) {
        if (active) {
          // Graceful subtle sway
          rig.visualGroup.rotation.z = Math.sin(t * Math.PI * 2) * 0.06 * env;
          rig.visualGroup.position.y = Math.sin(t * Math.PI) * 0.05;

          for (const p of rig.queenDressPanels) {
            const panelMesh = p.pivot.children[0];
            if (!panelMesh) continue;
            // Traveling wind gust billowing skirt outward with silky wave
            const wave = Math.sin(t * Math.PI * 5 - p.angle * 1.4);
            const billow = (0.42 + wave * 0.26) * env;
            panelMesh.rotation.x = p.baseTilt - billow;
            panelMesh.rotation.z = Math.cos(t * Math.PI * 4 + p.angle) * 0.14 * env;
          }

          if (rig.queenSash) {
            rig.queenSash.rotation.x = Math.sin(t * Math.PI * 4) * 0.45 * env + 0.55 * env;
            rig.queenSash.rotation.z = Math.cos(t * Math.PI * 5) * 0.28 * env;
          }
        } else {
          for (const p of rig.queenDressPanels) {
            const panelMesh = p.pivot.children[0];
            if (panelMesh) {
              panelMesh.rotation.set(p.baseTilt, 0, 0);
            }
          }
          if (rig.queenSash) {
            rig.queenSash.rotation.set(0, 0, 0);
          }
        }
      }
      break;
    }
  }
}
