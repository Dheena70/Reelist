import * as THREE from 'three';
import {
  DEFAULT_SEAT_LAYOUT,
  parseSeatId,
  isBestViewZoneSeat,
  getHallDimensionsForLayout,
  getSeatWorldPosForLayout,
} from './seatLayout.js';
import { getHallCameraPose, getSeatCameraPose } from './cinema3dRenderer.js';

function createRowLetterTexture(letter) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.font = '800 40px "IBM Plex Mono", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 32, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMarqueeScreenTexture(movieTitle = 'NOW SHOWING', movieDimension = '2D') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 440;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(512, 220, 40, 512, 220, 540);
    grad.addColorStop(0, '#1e2438');
    grad.addColorStop(0.55, '#0e111b');
    grad.addColorStop(1, '#040508');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 440);

    const flare = ctx.createLinearGradient(120, 220, 904, 220);
    flare.addColorStop(0, 'rgba(232, 181, 77, 0)');
    flare.addColorStop(0.5, movieDimension === '3D' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(232, 181, 77, 0.16)');
    flare.addColorStop(1, 'rgba(232, 181, 77, 0)');
    ctx.fillStyle = flare;
    ctx.fillRect(0, 150, 1024, 140);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 48px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(movieTitle || 'NOW SHOWING').slice(0, 32), 512, 200);

    ctx.fillStyle = movieDimension === '3D' ? '#38bdf8' : '#e8b54d';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.fillText(
      movieDimension === '3D' ? '21:9 CINEMASCOPE • REALD 3D LASER' : '21:9 CINEMASCOPE • 4K LASER',
      512,
      258
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoundedChairGeometry() {
  const shape = new THREE.Shape();
  const hw = 0.27;
  const h = 0.7;
  const r = 0.08;
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, h - r);
  shape.quadraticCurveTo(-hw, h, -hw + r, h);
  shape.lineTo(hw - r, h);
  shape.quadraticCurveTo(hw, h, hw, h - r);
  shape.lineTo(hw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

export function createCinema3dController(container) {
  if (!container) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
  } catch {
    return null;
  }

  const glCtx = typeof renderer.getContext === 'function' ? renderer.getContext() : null;
  if (!glCtx) {
    renderer.dispose?.();
    return null;
  }

  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020204');
  scene.fog = new THREE.FogExp2('#030306', 0.012);

  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.2, 110);

  // Lights (dynamically modulated between Dark Showtime mode & Light House Lights mode)
  const ambientLight = new THREE.AmbientLight('#cbd5e1', 0.55);
  scene.add(ambientLight);

  const hallTopLight = new THREE.DirectionalLight('#f8fafc', 1.15);
  hallTopLight.position.set(3, 18, 14);
  scene.add(hallTopLight);

  const screenBounceLight = new THREE.PointLight('#ffdca8', 2.4, 34, 1.3);
  screenBounceLight.position.set(0, 4.8, 1.6);
  scene.add(screenBounceLight);

  const screenSpotLight = new THREE.SpotLight('#e2e8f0', 4.5, 42, Math.PI * 0.45, 0.75, 1.2);
  screenSpotLight.position.set(0, 5.2, 0.8);
  screenSpotLight.target.position.set(0, 1.8, 14);
  scene.add(screenSpotLight);
  scene.add(screenSpotLight.target);

  // Materials shared across hall rebuilds
  const wallMat = new THREE.MeshStandardMaterial({ color: '#0c0d14', roughness: 0.9, metalness: 0.05 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#08090e', roughness: 0.85, metalness: 0.08 });
  const riserMat = new THREE.MeshStandardMaterial({ color: '#11131d', roughness: 0.82, metalness: 0.1 });
  const darkFloorMat = new THREE.MeshStandardMaterial({ color: '#050508', roughness: 0.92, metalness: 0.04 });
  const sconceMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
  const riserStepStripMat = new THREE.MeshBasicMaterial({ color: '#d97706' });
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#58111c', roughness: 0.85, metalness: 0.05 });

  let currentScreenTex = createMarqueeScreenTexture('NOW SHOWING', '2D');
  const screenMat = new THREE.MeshBasicMaterial({ map: currentScreenTex });

  // Shared 3D seat geometries & instanced base material
  const backGeo = createRoundedChairGeometry();
  const cushionGeo = new THREE.BoxGeometry(0.54, 0.16, 0.42);
  const headrestGeo = new THREE.CylinderGeometry(0.135, 0.145, 0.42, 12);
  headrestGeo.rotateZ(Math.PI * 0.5);
  const armGeo = new THREE.BoxGeometry(0.07, 0.075, 0.36);

  const chairInstMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.52,
    metalness: 0.1,
  });
  const armInstMat = new THREE.MeshStandardMaterial({
    color: '#0f1016',
    roughness: 0.85,
    metalness: 0.05,
  });

  // Dynamic layout containers
  const hallGroup = new THREE.Group();
  scene.add(hallGroup);
  const seatsGroup = new THREE.Group();
  scene.add(seatsGroup);

  let rowLabelMeshes = [];
  let layoutDisposableGeos = [];
  let layoutDisposableMats = [];
  let layoutDisposableTextures = [];
  let screenMesh = null;

  let activeLayout = DEFAULT_SEAT_LAYOUT;
  let activeHallDims = getHallDimensionsForLayout(DEFAULT_SEAT_LAYOUT);
  let activeLayoutKey = '';
  let seatEntries = [];
  let seatVisible = [];
  let cushionInst = null;
  let backInst = null;
  let headrestInst = null;
  let armLeftInst = null;
  let armRightInst = null;

  // Seated 3D viewer silhouette ("YOU") + golden sightlines to cinema screen
  const viewerPersonGroup = new THREE.Group();
  viewerPersonGroup.visible = false;
  scene.add(viewerPersonGroup);

  const viewerLapGeo = new THREE.BoxGeometry(0.32, 0.14, 0.34);
  const viewerTorsoGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.42, 16);
  const viewerShouldersGeo = new THREE.CapsuleGeometry(0.085, 0.24, 6, 12);
  const viewerNeckGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.1, 12);
  const viewerHeadGeo = new THREE.SphereGeometry(0.125, 20, 16);
  const viewerArmGeo = new THREE.CylinderGeometry(0.045, 0.042, 0.28, 10);
  const viewerHaloGeo = new THREE.TorusGeometry(0.19, 0.016, 8, 28);

  const viewerTrouserMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75, metalness: 0.08 });
  const viewerJacketMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#78350f',
    emissiveIntensity: 0.55,
    roughness: 0.48,
    metalness: 0.12,
  });
  const viewerHeadMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    emissive: '#334155',
    emissiveIntensity: 0.35,
    roughness: 0.55,
    metalness: 0.05,
  });
  const viewerHaloMat = new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.85 });

  const viewerLap = new THREE.Mesh(viewerLapGeo, viewerTrouserMat);
  viewerLap.position.set(0, 0.34, -0.09);
  viewerPersonGroup.add(viewerLap);

  const viewerTorso = new THREE.Mesh(viewerTorsoGeo, viewerJacketMat);
  viewerTorso.position.set(0, 0.62, 0.01);
  viewerPersonGroup.add(viewerTorso);

  const viewerShoulders = new THREE.Mesh(viewerShouldersGeo, viewerJacketMat);
  viewerShoulders.rotation.z = Math.PI / 2;
  viewerShoulders.position.set(0, 0.79, 0.01);
  viewerPersonGroup.add(viewerShoulders);

  const viewerLeftArm = new THREE.Mesh(viewerArmGeo, viewerJacketMat);
  viewerLeftArm.rotation.x = Math.PI / 2;
  viewerLeftArm.position.set(-0.22, 0.5, -0.09);
  viewerPersonGroup.add(viewerLeftArm);

  const viewerRightArm = new THREE.Mesh(viewerArmGeo, viewerJacketMat);
  viewerRightArm.rotation.x = Math.PI / 2;
  viewerRightArm.position.set(0.22, 0.5, -0.09);
  viewerPersonGroup.add(viewerRightArm);

  const viewerNeck = new THREE.Mesh(viewerNeckGeo, viewerHeadMat);
  viewerNeck.position.set(0, 0.89, -0.01);
  viewerPersonGroup.add(viewerNeck);

  const viewerHead = new THREE.Mesh(viewerHeadGeo, viewerHeadMat);
  viewerHead.position.set(0, 1.04, -0.03);
  viewerPersonGroup.add(viewerHead);

  const viewerHalo = new THREE.Mesh(viewerHaloGeo, viewerHaloMat);
  viewerHalo.rotation.x = Math.PI / 2;
  viewerHalo.position.set(0, 1.24, -0.03);
  viewerPersonGroup.add(viewerHalo);

  const sightlinePositions = new Float32Array(8 * 3);
  const sightlineGeo = new THREE.BufferGeometry();
  sightlineGeo.setAttribute('position', new THREE.BufferAttribute(sightlinePositions, 3));
  const sightlineMat = new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.44 });
  const viewerSightlines = new THREE.LineSegments(sightlineGeo, sightlineMat);
  viewerSightlines.visible = false;
  scene.add(viewerSightlines);

  function clearLayoutMeshes() {
    while (hallGroup.children.length > 0) {
      hallGroup.remove(hallGroup.children[0]);
    }
    while (seatsGroup.children.length > 0) {
      seatsGroup.remove(seatsGroup.children[0]);
    }
    if (screenMesh) {
      scene.remove(screenMesh);
      screenMesh = null;
    }
    layoutDisposableGeos.forEach((g) => g.dispose?.());
    layoutDisposableMats.forEach((m) => m.dispose?.());
    layoutDisposableTextures.forEach((t) => t.dispose?.());
    layoutDisposableGeos = [];
    layoutDisposableMats = [];
    layoutDisposableTextures = [];
    rowLabelMeshes = [];
  }

  function rebuildHallAndSeats(layout) {
    clearLayoutMeshes();
    activeLayout = layout?.seats?.length ? layout : DEFAULT_SEAT_LAYOUT;
    activeHallDims = getHallDimensionsForLayout(activeLayout);
    const d = activeHallDims;

    const wallW = d.hallHalfW * 2 + 0.4;
    const floorGeo = new THREE.BoxGeometry(wallW, 0.3, d.hallDepth + 2);
    const wallGeo = new THREE.BoxGeometry(0.3, d.ceilingY + 0.6, d.hallDepth + 2);
    const ceilGeo = new THREE.BoxGeometry(wallW, 0.25, d.hallDepth + 2);
    layoutDisposableGeos.push(floorGeo, wallGeo, ceilGeo);

    const stageFloor = new THREE.Mesh(floorGeo, floorMat);
    stageFloor.position.set(0, -0.15, d.hallDepth * 0.5);
    hallGroup.add(stageFloor);

    const leftWall = new THREE.Mesh(wallGeo, wallMat);
    leftWall.position.set(-d.hallHalfW - 0.15, d.ceilingY * 0.5, d.hallDepth * 0.5);
    hallGroup.add(leftWall);

    const rightWall = new THREE.Mesh(wallGeo, wallMat);
    rightWall.position.set(d.hallHalfW + 0.15, d.ceilingY * 0.5, d.hallDepth * 0.5);
    hallGroup.add(rightWall);

    const ceilingMesh = new THREE.Mesh(ceilGeo, darkFloorMat);
    ceilingMesh.position.set(0, d.ceilingY + 0.12, d.hallDepth * 0.5);
    hallGroup.add(ceilingMesh);

    const sconceGeo = new THREE.BoxGeometry(0.08, 2.2, 0.14);
    layoutDisposableGeos.push(sconceGeo);
    const ribStep = Math.max(3.6, d.hallDepth / 5);
    for (let rz = 3.8; rz < d.hallDepth - 1.5; rz += ribStep) {
      for (const side of [-1, 1]) {
        const strip = new THREE.Mesh(sconceGeo, sconceMat);
        const floorY = Math.max(0, (rz - 3.0) * 0.2);
        strip.position.set(side * (d.hallHalfW - 0.04), floorY + 2.6, rz);
        hallGroup.add(strip);
      }
    }

    const deckW = d.hallHalfW - 0.45;
    const deckGeo = new THREE.BoxGeometry(deckW * 2, 0.36, d.rowPitchZ * 0.94);
    const stepBarGeo = new THREE.BoxGeometry(1.1, 0.025, 0.05);
    const letterGeo = new THREE.PlaneGeometry(0.5, 0.5);
    layoutDisposableGeos.push(deckGeo, stepBarGeo, letterGeo);

    for (let rIdx = 0; rIdx < activeLayout.rows.length; rIdx++) {
      const rowMeta = activeLayout.rows[rIdx];
      const rowPos = getSeatWorldPosForLayout(rIdx, rowMeta.cols[0] || 1, activeLayout);
      const deck = new THREE.Mesh(deckGeo, riserMat);
      deck.position.set(0, rowPos.y - 0.18, rowPos.z);
      hallGroup.add(deck);

      const stepBar = new THREE.Mesh(stepBarGeo, riserStepStripMat);
      stepBar.position.set(0, rowPos.y + 0.015, rowPos.z - d.rowPitchZ * 0.44);
      hallGroup.add(stepBar);

      const letterTex = createRowLetterTexture(rowMeta.row);
      layoutDisposableTextures.push(letterTex);
      const letterMat = new THREE.MeshBasicMaterial({ map: letterTex, transparent: true, depthWrite: false });
      layoutDisposableMats.push(letterMat);

      for (const sideX of [-(deckW - 0.38), deckW - 0.38]) {
        const m = new THREE.Mesh(letterGeo, letterMat);
        m.rotation.x = -Math.PI * 0.5;
        m.position.set(sideX, rowPos.y + 0.02, rowPos.z);
        hallGroup.add(m);
        rowLabelMeshes.push(m);
      }
    }

    const curtainGeo = new THREE.BoxGeometry(0.65, d.screenH + 1.8, 0.35);
    layoutDisposableGeos.push(curtainGeo);
    const curtainX = d.screenW * 0.5 + 0.42;
    const leftCurtain = new THREE.Mesh(curtainGeo, curtainMat);
    leftCurtain.position.set(-curtainX, d.screenCenterY - 0.4, 0.95);
    hallGroup.add(leftCurtain);

    const rightCurtain = new THREE.Mesh(curtainGeo, curtainMat);
    rightCurtain.position.set(curtainX, d.screenCenterY - 0.4, 0.95);
    hallGroup.add(rightCurtain);

    const screenSegments = 24;
    const screenGeo = new THREE.PlaneGeometry(d.screenW, d.screenH, screenSegments, 1);
    const posAttr = screenGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const normX = x / (d.screenW * 0.5);
      posAttr.setZ(i, 0.58 * normX * normX);
    }
    screenGeo.computeVertexNormals();
    layoutDisposableGeos.push(screenGeo);

    screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, d.screenCenterY, 0.35);
    scene.add(screenMesh);

    // Build high-performance InstancedMeshes for all chairs in the auditorium
    const count = activeLayout.seats.length;
    cushionInst = new THREE.InstancedMesh(cushionGeo, chairInstMat, count);
    backInst = new THREE.InstancedMesh(backGeo, chairInstMat, count);
    headrestInst = new THREE.InstancedMesh(headrestGeo, chairInstMat, count);
    armLeftInst = new THREE.InstancedMesh(armGeo, armInstMat, count);
    armRightInst = new THREE.InstancedMesh(armGeo, armInstMat, count);

    [cushionInst, backInst, headrestInst, armLeftInst, armRightInst].forEach((inst) => {
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      seatsGroup.add(inst);
    });

    const scaleX = d.seatPitchX < 0.72 ? 0.84 : d.seatPitchX < 0.8 ? 0.92 : 1.0;
    const defaultCol = new THREE.Color('#eef2f6');
    const tempMatrix = new THREE.Matrix4();
    const backRot = new THREE.Euler(0.1, 0, 0);
    const zeroQuat = new THREE.Quaternion();
    const backQuat = new THREE.Quaternion().setFromEuler(backRot);

    seatEntries = activeLayout.seats.map((s, idx) => {
      const pos = getSeatWorldPosForLayout(s.rowIndex, s.colNumber, activeLayout);
      const seatScale = new THREE.Vector3(scaleX, 1, 1);

      tempMatrix.compose(new THREE.Vector3(pos.x, pos.y + 0.24, pos.z - 0.06), zeroQuat, seatScale);
      cushionInst.setMatrixAt(idx, tempMatrix);
      cushionInst.setColorAt(idx, defaultCol);

      tempMatrix.compose(new THREE.Vector3(pos.x, pos.y + 0.58, pos.z + 0.15), backQuat, seatScale);
      backInst.setMatrixAt(idx, tempMatrix);
      backInst.setColorAt(idx, defaultCol);

      tempMatrix.compose(new THREE.Vector3(pos.x, pos.y + 0.91, pos.z + 0.13), zeroQuat, seatScale);
      headrestInst.setMatrixAt(idx, tempMatrix);
      headrestInst.setColorAt(idx, defaultCol);

      tempMatrix.compose(new THREE.Vector3(pos.x - 0.29 * scaleX, pos.y + 0.42, pos.z - 0.02), zeroQuat, seatScale);
      armLeftInst.setMatrixAt(idx, tempMatrix);

      tempMatrix.compose(new THREE.Vector3(pos.x + 0.29 * scaleX, pos.y + 0.42, pos.z - 0.02), zeroQuat, seatScale);
      armRightInst.setMatrixAt(idx, tempMatrix);

      return {
        idx,
        seatId: s.seatId,
        rIdx: s.rowIndex,
        col: s.colNumber,
        pos,
        scaleX,
      };
    });
    seatVisible = new Array(count).fill(true);

    cushionInst.instanceMatrix.needsUpdate = true;
    backInst.instanceMatrix.needsUpdate = true;
    headrestInst.instanceMatrix.needsUpdate = true;
    armLeftInst.instanceMatrix.needsUpdate = true;
    armRightInst.instanceMatrix.needsUpdate = true;
    if (cushionInst.instanceColor) cushionInst.instanceColor.needsUpdate = true;
    if (backInst.instanceColor) backInst.instanceColor.needsUpdate = true;
    if (headrestInst.instanceColor) headrestInst.instanceColor.needsUpdate = true;
  }

  let lastImageUrl = null;
  let lastFallbackKey = '';

  function syncScreenTexture({ movieTitle, movieDimension, screenImageUrl, onReady }) {
    if (screenImageUrl && screenImageUrl !== lastImageUrl) {
      lastImageUrl = screenImageUrl;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        if (currentScreenTex) currentScreenTex.dispose();
        currentScreenTex = tex;
        screenMat.map = tex;
        screenMat.needsUpdate = true;
        onReady?.();
      };
      img.onerror = () => {
        const nextTex = createMarqueeScreenTexture(movieTitle, movieDimension);
        if (currentScreenTex) currentScreenTex.dispose();
        currentScreenTex = nextTex;
        screenMat.map = nextTex;
        screenMat.needsUpdate = true;
        onReady?.();
      };
      img.src = screenImageUrl;
      return;
    }

    const fk = `${movieTitle}|${movieDimension}`;
    if (!screenImageUrl && fk !== lastFallbackKey) {
      lastFallbackKey = fk;
      lastImageUrl = null;
      const nextTex = createMarqueeScreenTexture(movieTitle, movieDimension);
      if (currentScreenTex) currentScreenTex.dispose();
      currentScreenTex = nextTex;
      screenMat.map = nextTex;
      screenMat.needsUpdate = true;
      onReady?.();
    }
  }

  let lastSceneState = {
    mode: 'seat',
    lightingMode: 'dark',
    layout: DEFAULT_SEAT_LAYOUT,
    occupiedSeats: [],
    selectedSeats: [],
    previewSeat: 'E6',
  };

  function updateViewerFigureGeometry(previewSeatId) {
    const fallbackSeat = activeLayout.seats[Math.floor(activeLayout.seats.length / 2)]?.seatId || 'E6';
    const activeParsed = parseSeatId(previewSeatId, activeLayout) || parseSeatId(fallbackSeat, activeLayout);
    if (!activeParsed) return;

    const pos = getSeatWorldPosForLayout(activeParsed.rowIndex, activeParsed.colNumber, activeLayout);
    viewerPersonGroup.position.set(pos.x, pos.y, pos.z);

    const d = activeHallDims;
    const hw = d.screenW * 0.45;
    const yTop = d.screenCenterY + d.screenH * 0.46;
    const yBot = d.screenCenterY - d.screenH * 0.46;
    const eyeX = pos.x;
    const eyeY = pos.y + 1.06;
    const eyeZ = pos.z - 0.14;
    const corners = [
      [-hw, yTop, 0.35],
      [hw, yTop, 0.35],
      [hw, yBot, 0.35],
      [-hw, yBot, 0.35],
    ];
    const attr = sightlineGeo.getAttribute('position');
    for (let i = 0; i < corners.length; i++) {
      attr.setXYZ(i * 2, eyeX, eyeY, eyeZ);
      attr.setXYZ(i * 2 + 1, corners[i][0], corners[i][1], corners[i][2]);
    }
    attr.needsUpdate = true;
  }

  const colSelected = new THREE.Color('#ef4444');
  const colPreview = new THREE.Color('#22c55e');
  const colOccupiedDark = new THREE.Color('#1b1d26');
  const colOccupiedLight = new THREE.Color('#334155');
  const colBest = new THREE.Color('#f59e0b');
  const colAvailable = new THREE.Color('#eef2f6');
  const colSeatPovFront = new THREE.Color('#291015');
  const colSeatPovFrontSel = new THREE.Color('#164e32');

  const tmpM = new THREE.Matrix4();
  const hideScale = new THREE.Vector3(0, 0, 0);
  const zeroQuat = new THREE.Quaternion();
  const backQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0, 0));

  function syncSeatAndViewerVisibility(isPulledBack = false, eyeZ = null) {
    if (!cushionInst || !backInst || !headrestInst || !armLeftInst || !armRightInst) return;
    const { mode, lightingMode, occupiedSeats, selectedSeats, previewSeat } = lastSceneState;
    const isSeatPov = mode === 'seat';
    const isLight = lightingMode === 'light';
    const showSeatedViewer = mode === 'hall' || (isSeatPov && isPulledBack);
    const occSet = new Set(occupiedSeats);
    const selSet = new Set(selectedSeats);
    const activeParsed = parseSeatId(previewSeat, activeLayout);

    // Distinct Light (House Lights ON) vs Dark (Showtime Lights OFF) auditorium ambiance
    if (isLight) {
      scene.background.set('#0b0e17');
      scene.fog.color.set('#0d111b');
      ambientLight.intensity = 1.15;
      hallTopLight.intensity = 1.65;
      screenBounceLight.intensity = 1.4;
      screenSpotLight.intensity = 2.0;
      wallMat.color.set('#1a1f2e');
      floorMat.color.set('#131722');
      riserMat.color.set('#1d2232');
      darkFloorMat.color.set('#12151f');
      sconceMat.color.set('#fbbf24');
      riserStepStripMat.color.set('#f59e0b');
    } else {
      scene.background.set('#020204');
      scene.fog.color.set('#030306');
      ambientLight.intensity = !isSeatPov ? 0.68 : isPulledBack ? 0.42 : 0.14;
      hallTopLight.intensity = !isSeatPov ? 1.12 : isPulledBack ? 0.52 : 0.12;
      screenBounceLight.intensity = isSeatPov ? 4.2 : 1.8;
      screenSpotLight.intensity = isSeatPov ? 6.5 : 2.2;
      wallMat.color.set('#0c0d14');
      floorMat.color.set('#08090e');
      riserMat.color.set(!isSeatPov ? '#11131d' : isPulledBack ? '#0b0d15' : '#06070a');
      darkFloorMat.color.set('#050508');
      sconceMat.color.set(!isSeatPov ? '#f59e0b' : isPulledBack ? '#92400e' : '#2b1b09');
      riserStepStripMat.color.set('#d97706');
    }

    rowLabelMeshes.forEach((m) => {
      m.visible = !isSeatPov || isPulledBack || isLight;
    });

    viewerPersonGroup.visible = showSeatedViewer;
    viewerSightlines.visible = showSeatedViewer;

    for (let i = 0; i < seatEntries.length; i++) {
      const item = seatEntries[i];
      const { seatId, rIdx, col, pos, scaleX } = item;
      const isOwn = isSeatPov && activeParsed && rIdx === activeParsed.rowIndex && col === activeParsed.colNumber;
      const behindCamera = isSeatPov && (
        isPulledBack
          ? eyeZ !== null && pos.z > eyeZ - 0.35
          : Boolean(activeParsed && rIdx > activeParsed.rowIndex)
      );
      const vis = (!isOwn || isPulledBack) && !behindCamera;
      seatVisible[i] = vis;

      const sVec = vis ? new THREE.Vector3(scaleX, 1, 1) : hideScale;
      const pVec = (yOff, zOff) => new THREE.Vector3(pos.x, pos.y + yOff, pos.z + zOff);

      tmpM.compose(pVec(0.24, -0.06), zeroQuat, sVec);
      cushionInst.setMatrixAt(i, tmpM);

      tmpM.compose(pVec(0.58, 0.15), backQuat, sVec);
      backInst.setMatrixAt(i, tmpM);

      tmpM.compose(pVec(0.91, 0.13), zeroQuat, sVec);
      headrestInst.setMatrixAt(i, tmpM);

      tmpM.compose(new THREE.Vector3(pos.x - 0.29 * scaleX, pos.y + 0.42, pos.z - 0.02), zeroQuat, sVec);
      armLeftInst.setMatrixAt(i, tmpM);

      tmpM.compose(new THREE.Vector3(pos.x + 0.29 * scaleX, pos.y + 0.42, pos.z - 0.02), zeroQuat, sVec);
      armRightInst.setMatrixAt(i, tmpM);

      if (!vis) continue;

      const isSelected = selSet.has(seatId);
      const isPreview = seatId === previewSeat;
      const isOccupied = occSet.has(seatId);
      const inZone = isBestViewZoneSeat(seatId, activeLayout);

      let colObj;
      if (isSeatPov && !isPulledBack && !isLight) {
        colObj = isSelected ? colSeatPovFrontSel : colSeatPovFront;
      } else if (isPreview) {
        colObj = colPreview;
      } else if (isSelected) {
        colObj = colSelected;
      } else if (isOccupied) {
        colObj = isLight ? colOccupiedLight : colOccupiedDark;
      } else if (inZone) {
        colObj = colBest;
      } else {
        colObj = colAvailable;
      }

      cushionInst.setColorAt(i, colObj);
      backInst.setColorAt(i, colObj);
      headrestInst.setColorAt(i, colObj);
    }

    cushionInst.instanceMatrix.needsUpdate = true;
    backInst.instanceMatrix.needsUpdate = true;
    headrestInst.instanceMatrix.needsUpdate = true;
    armLeftInst.instanceMatrix.needsUpdate = true;
    armRightInst.instanceMatrix.needsUpdate = true;
    if (cushionInst.instanceColor) cushionInst.instanceColor.needsUpdate = true;
    if (backInst.instanceColor) backInst.instanceColor.needsUpdate = true;
    if (headrestInst.instanceColor) headrestInst.instanceColor.needsUpdate = true;
  }

  function applySceneState({
    mode = 'seat',
    lightingMode = 'dark',
    layout = DEFAULT_SEAT_LAYOUT,
    movieTitle = '',
    movieDimension = '2D',
    screenImageUrl = null,
    occupiedSeats = [],
    selectedSeats = [],
    previewSeat = 'E6',
    onReady,
  }) {
    const nextLayout = layout?.seats?.length ? layout : DEFAULT_SEAT_LAYOUT;
    const nextKey = `${nextLayout.id || 'default'}_${nextLayout.totalSeats}`;
    if (nextKey !== activeLayoutKey) {
      activeLayoutKey = nextKey;
      rebuildHallAndSeats(nextLayout);
    }

    syncScreenTexture({ movieTitle, movieDimension, screenImageUrl, onReady });
    lastSceneState = {
      mode,
      lightingMode,
      layout: nextLayout,
      occupiedSeats,
      selectedSeats,
      previewSeat,
    };
    updateViewerFigureGeometry(previewSeat);
    syncSeatAndViewerVisibility(false, null);
  }

  function renderPose(camPose) {
    if (!camPose?.eye) return { screenRect: null };
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 430;
    if (width <= 0 || height <= 0) return { screenRect: null };

    syncSeatAndViewerVisibility(Boolean(camPose.isPulledBack), camPose.eye.z);

    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    camera.fov = Math.max(30, Math.min(72, 46 / (camPose.fovScale || 1)));
    camera.updateProjectionMatrix();
    camera.position.set(camPose.eye.x, camPose.eye.y, camPose.eye.z);

    const lookDist = 14;
    const cosP = Math.cos(camPose.pitch);
    const dirX = Math.sin(camPose.yaw) * cosP;
    const dirY = Math.sin(camPose.pitch);
    const dirZ = -Math.cos(camPose.yaw) * cosP;
    camera.lookAt(
      camPose.eye.x + dirX * lookDist,
      camPose.eye.y + dirY * lookDist,
      camPose.eye.z + dirZ * lookDist
    );

    renderer.render(scene, camera);

    const d = activeHallDims;
    const hw = d.screenW * 0.5;
    const yBot = d.screenCenterY - d.screenH * 0.5;
    const yTop = d.screenCenterY + d.screenH * 0.5;
    const corners = [
      new THREE.Vector3(-hw, yTop, 0.93),
      new THREE.Vector3(hw, yTop, 0.93),
      new THREE.Vector3(hw, yBot, 0.93),
      new THREE.Vector3(-hw, yBot, 0.93),
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const c of corners) {
      c.project(camera);
      const sx = (c.x * 0.5 + 0.5) * width;
      const sy = (-c.y * 0.5 + 0.5) * height;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }

    const screenRect =
      Number.isFinite(minX) && maxX > minX && maxY > minY
        ? { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
        : null;

    return { screenRect };
  }

  function renderFrame({ mode, seatId, orbitYaw, orbitPitch, orbitZoom, lookYaw, lookPitch, lookZoom, layout }) {
    const useLayout = layout?.seats?.length ? layout : activeLayout;
    const pose =
      mode === 'hall'
        ? getHallCameraPose(orbitYaw, orbitPitch, orbitZoom, useLayout)
        : getSeatCameraPose(seatId, lookYaw, lookPitch, lookZoom, useLayout);
    return renderPose(pose);
  }

  const raycaster = new THREE.Raycaster();
  function pickSeatAtClientPoint(clientX, clientY) {
    if (!backInst || !headrestInst) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects([backInst, headrestInst], false);
    for (const hit of hits) {
      const idx = hit.instanceId;
      if (typeof idx === 'number' && seatVisible[idx] && seatEntries[idx]?.seatId) {
        return seatEntries[idx].seatId;
      }
    }
    return null;
  }

  function dispose() {
    clearLayoutMeshes();
    backGeo.dispose();
    cushionGeo.dispose();
    headrestGeo.dispose();
    armGeo.dispose();
    viewerLapGeo.dispose();
    viewerTorsoGeo.dispose();
    viewerShouldersGeo.dispose();
    viewerNeckGeo.dispose();
    viewerHeadGeo.dispose();
    viewerArmGeo.dispose();
    viewerHaloGeo.dispose();
    sightlineGeo.dispose();
    chairInstMat.dispose();
    armInstMat.dispose();
    viewerTrouserMat.dispose();
    viewerJacketMat.dispose();
    viewerHeadMat.dispose();
    viewerHaloMat.dispose();
    sightlineMat.dispose();
    wallMat.dispose();
    floorMat.dispose();
    riserMat.dispose();
    darkFloorMat.dispose();
    sconceMat.dispose();
    riserStepStripMat.dispose();
    curtainMat.dispose();
    screenMat.dispose();
    if (currentScreenTex) currentScreenTex.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    applySceneState,
    renderPose,
    renderFrame,
    pickSeatAtClientPoint,
    dispose,
  };
}
