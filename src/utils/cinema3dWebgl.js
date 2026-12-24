import * as THREE from 'three';
import { SEAT_ROWS, COLS_PER_ROW, parseSeatId, isBestViewZoneSeat } from './seatLayout.js';
import { getSeatWorldPos, getHallCameraPose, getSeatCameraPose } from './cinema3dRenderer.js';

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

    // Subtle widescreen flare bar
    const flare = ctx.createLinearGradient(120, 220, 904, 220);
    flare.addColorStop(0, 'rgba(232, 181, 77, 0)');
    flare.addColorStop(0.5, movieDimension === '3D' ? 'rgba(56, 189, 248, 0.14)' : 'rgba(232, 181, 77, 0.14)');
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
  // Smooth rounded recliner backrest shape extruded softly
  const shape = new THREE.Shape();
  const hw = 0.28;
  const h = 0.72;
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
  scene.fog = new THREE.FogExp2('#030306', 0.018);

  const camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.2, 60);

  // Lights
  const ambientLight = new THREE.AmbientLight('#cbd5e1', 0.55);
  scene.add(ambientLight);

  const hallTopLight = new THREE.DirectionalLight('#f8fafc', 1.15);
  hallTopLight.position.set(2, 13, 12);
  scene.add(hallTopLight);

  const screenBounceLight = new THREE.PointLight('#ffdca8', 2.4, 24, 1.4);
  screenBounceLight.position.set(0, 4.6, 1.5);
  scene.add(screenBounceLight);

  const screenSpotLight = new THREE.SpotLight('#e2e8f0', 4.5, 28, Math.PI * 0.42, 0.75, 1.3);
  screenSpotLight.position.set(0, 4.8, 0.8);
  screenSpotLight.target.position.set(0, 1.6, 12);
  scene.add(screenSpotLight);
  scene.add(screenSpotLight.target);

  // Auditorium dark walls, ceiling, sloped floor & stage
  const hallGroup = new THREE.Group();
  scene.add(hallGroup);

  const wallMat = new THREE.MeshStandardMaterial({ color: '#0c0d14', roughness: 0.9, metalness: 0.05 });
  const floorMat = new THREE.MeshStandardMaterial({ color: '#08090e', roughness: 0.85, metalness: 0.08 });
  const riserMat = new THREE.MeshStandardMaterial({ color: '#11131d', roughness: 0.82, metalness: 0.1 });
  const darkFloorMat = new THREE.MeshStandardMaterial({ color: '#050508', roughness: 0.92, metalness: 0.04 });

  const stageFloor = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.3, 21), floorMat);
  stageFloor.position.set(0, -0.15, 9.8);
  hallGroup.add(stageFloor);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 10, 21), wallMat);
  leftWall.position.set(-7.95, 4.6, 9.8);
  hallGroup.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 10, 21), wallMat);
  rightWall.position.set(7.95, 4.6, 9.8);
  hallGroup.add(rightWall);

  const ceilingMesh = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.25, 21), darkFloorMat);
  ceilingMesh.position.set(0, 9.6, 9.8);
  hallGroup.add(ceilingMesh);

  // Warm vertical wall sconces (brighter in Hall mode, dimmed in Seat POV)
  const sconceMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
  const sconceMeshes = [];
  for (const rz of [4.0, 7.6, 11.2, 14.8]) {
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.14), sconceMat);
      const floorY = Math.max(0, (rz - 3.0) * 0.24);
      strip.position.set(side * 7.75, floorY + 2.8, rz);
      hallGroup.add(strip);
      sconceMeshes.push(strip);
    }
  }

  // Stepped tier risers + bold aisle floor row letters
  const rowDeckMeshes = [];
  const rowLabelMeshes = [];
  const riserStepStripMat = new THREE.MeshBasicMaterial({ color: '#d97706' });
  const disposableTextures = [];

  for (let rIdx = 0; rIdx < SEAT_ROWS.length; rIdx++) {
    const rowMeta = SEAT_ROWS[rIdx];
    const rowPos = getSeatWorldPos(rIdx, 6);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.36, 1.38), riserMat);
    deck.position.set(0, rowPos.y - 0.18, rowPos.z);
    hallGroup.add(deck);
    rowDeckMeshes.push(deck);

    // Subtle amber aisle step indicator
    const stepBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.025, 0.05), riserStepStripMat);
    stepBar.position.set(0, rowPos.y + 0.015, rowPos.z - 0.64);
    hallGroup.add(stepBar);

    // Crisp floor-painted row letters along BOTH sides of the center aisle
    const letterTex = createRowLetterTexture(rowMeta.row);
    disposableTextures.push(letterTex);
    const letterMat = new THREE.MeshBasicMaterial({
      map: letterTex,
      transparent: true,
      depthWrite: false,
    });
    const letterGeo = new THREE.PlaneGeometry(0.55, 0.55);
    for (const sideX of [-0.66, 0.66]) {
      const m = new THREE.Mesh(letterGeo, letterMat);
      m.rotation.x = -Math.PI * 0.5;
      m.position.set(sideX, rowPos.y + 0.02, rowPos.z);
      hallGroup.add(m);
      rowLabelMeshes.push(m);
    }
  }

  // Red velvet side curtains framing curved screen
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#58111c', roughness: 0.85, metalness: 0.05 });
  const curtainGeo = new THREE.BoxGeometry(0.65, 7.6, 0.35);
  const leftCurtain = new THREE.Mesh(curtainGeo, curtainMat);
  leftCurtain.position.set(-7.42, 3.8, 0.95);
  hallGroup.add(leftCurtain);

  const rightCurtain = new THREE.Mesh(curtainGeo, curtainMat);
  rightCurtain.position.set(7.42, 3.8, 0.95);
  hallGroup.add(rightCurtain);

  // Curved Cinema Screen Mesh
  const screenSegments = 24;
  const screenW = 14.0;
  const screenH = 5.8;
  const screenGeo = new THREE.PlaneGeometry(screenW, screenH, screenSegments, 1);
  const posAttr = screenGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const normX = x / (screenW * 0.5);
    posAttr.setZ(i, 0.58 * normX * normX);
  }
  screenGeo.computeVertexNormals();

  let currentScreenTex = createMarqueeScreenTexture('NOW SHOWING', '2D');
  const screenMat = new THREE.MeshBasicMaterial({ map: currentScreenTex });
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, 4.55, 0.35);
  scene.add(screenMesh);

  // Shared 3D seat geometries
  const backGeo = createRoundedChairGeometry();
  const cushionGeo = new THREE.BoxGeometry(0.56, 0.16, 0.44);
  const headrestGeo = new THREE.CylinderGeometry(0.14, 0.15, 0.44, 14);
  headrestGeo.rotateZ(Math.PI * 0.5);
  const armGeo = new THREE.BoxGeometry(0.08, 0.08, 0.38);

  const seatMeshes = [];
  const clickableTargets = [];
  const seatMaterialMap = {
    availableHall: new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.55, metalness: 0.08 }),
    bestHall: new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5, metalness: 0.12 }),
    occupiedHall: new THREE.MeshStandardMaterial({ color: '#1b1d26', roughness: 0.75, metalness: 0.05 }),
    selectedHall: new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45, metalness: 0.12 }),
    previewHall: new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.42, metalness: 0.15 }),
    seatPovFront: new THREE.MeshStandardMaterial({ color: '#291015', roughness: 0.52, metalness: 0.15 }),
    seatPovFrontSelected: new THREE.MeshStandardMaterial({ color: '#164e32', roughness: 0.48, metalness: 0.16 }),
    armDark: new THREE.MeshStandardMaterial({ color: '#0f1016', roughness: 0.85, metalness: 0.05 }),
  };

  for (let rIdx = 0; rIdx < SEAT_ROWS.length; rIdx++) {
    const rowLetter = SEAT_ROWS[rIdx].row;
    for (let col = 1; col <= COLS_PER_ROW; col++) {
      const seatId = `${rowLetter}${col}`;
      const pos = getSeatWorldPos(rIdx, col);

      const group = new THREE.Group();
      group.position.set(pos.x, pos.y, pos.z);

      const cushion = new THREE.Mesh(cushionGeo, seatMaterialMap.availableHall);
      cushion.position.set(0, 0.24, -0.06);
      group.add(cushion);

      const back = new THREE.Mesh(backGeo, seatMaterialMap.availableHall);
      back.position.set(0, 0.58, 0.15);
      back.rotation.x = 0.1;
      back.userData = { seatId };
      group.add(back);

      const headrest = new THREE.Mesh(headrestGeo, seatMaterialMap.availableHall);
      headrest.position.set(0, 0.92, 0.13);
      headrest.userData = { seatId };
      group.add(headrest);

      const leftArm = new THREE.Mesh(armGeo, seatMaterialMap.armDark);
      leftArm.position.set(-0.31, 0.42, -0.02);
      group.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, seatMaterialMap.armDark);
      rightArm.position.set(0.31, 0.42, -0.02);
      group.add(rightArm);

      scene.add(group);
      seatMeshes.push({
        seatId,
        rIdx,
        col,
        group,
        cushion,
        back,
        headrest,
      });
      clickableTargets.push(back, headrest);
    }
  }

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

  const viewerTrouserMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.75,
    metalness: 0.08,
  });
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
  const viewerHaloMat = new THREE.MeshBasicMaterial({
    color: '#fde68a',
    transparent: true,
    opacity: 0.85,
  });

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
  const sightlineMat = new THREE.LineBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.44,
  });
  const viewerSightlines = new THREE.LineSegments(sightlineGeo, sightlineMat);
  viewerSightlines.visible = false;
  scene.add(viewerSightlines);

  let lastSceneState = {
    mode: 'seat',
    occupiedSeats: [],
    selectedSeats: [],
    previewSeat: 'E6',
  };

  function updateViewerFigureGeometry(previewSeatId) {
    const activeParsed = parseSeatId(previewSeatId) || parseSeatId('E6');
    const pos = getSeatWorldPos(activeParsed.rowIndex, activeParsed.colNumber);
    viewerPersonGroup.position.set(pos.x, pos.y, pos.z);

    const eyeX = pos.x;
    const eyeY = pos.y + 1.06;
    const eyeZ = pos.z - 0.14;
    const corners = [
      [-5.6, 7.1, 0.35],
      [5.6, 7.1, 0.35],
      [5.6, 1.8, 0.35],
      [-5.6, 1.8, 0.35],
    ];
    const attr = sightlineGeo.getAttribute('position');
    for (let i = 0; i < corners.length; i++) {
      attr.setXYZ(i * 2, eyeX, eyeY, eyeZ);
      attr.setXYZ(i * 2 + 1, corners[i][0], corners[i][1], corners[i][2]);
    }
    attr.needsUpdate = true;
  }

  function syncSeatAndViewerVisibility(isPulledBack = false, eyeZ = null) {
    const { mode, occupiedSeats, selectedSeats, previewSeat } = lastSceneState;
    const isSeatPov = mode === 'seat';
    const showSeatedViewer = mode === 'hall' || (isSeatPov && isPulledBack);
    const occSet = new Set(occupiedSeats);
    const selSet = new Set(selectedSeats);
    const activeParsed = parseSeatId(previewSeat);

    ambientLight.intensity = !isSeatPov ? 0.7 : isPulledBack ? 0.38 : 0.14;
    hallTopLight.intensity = !isSeatPov ? 1.15 : isPulledBack ? 0.52 : 0.12;
    screenBounceLight.intensity = isSeatPov ? 4.2 : 1.8;
    screenSpotLight.intensity = isSeatPov ? 6.5 : 2.2;
    sconceMat.color.set(!isSeatPov ? '#f59e0b' : isPulledBack ? '#92400e' : '#2b1b09');
    riserMat.color.set(!isSeatPov ? '#11131d' : isPulledBack ? '#0b0d15' : '#06070a');
    rowLabelMeshes.forEach((m) => {
      m.visible = !isSeatPov || isPulledBack;
    });

    viewerPersonGroup.visible = showSeatedViewer;
    viewerSightlines.visible = showSeatedViewer;

    for (const item of seatMeshes) {
      const { seatId, rIdx, col, group, cushion, back, headrest } = item;
      const isOwn = isSeatPov && activeParsed && rIdx === activeParsed.rowIndex && col === activeParsed.colNumber;
      const behindCamera = isSeatPov && (
        isPulledBack
          ? eyeZ !== null && group.position.z > eyeZ - 0.35
          : Boolean(activeParsed && rIdx > activeParsed.rowIndex)
      );
      group.visible = (!isOwn || isPulledBack) && !behindCamera;
      if (!group.visible) continue;

      const isSelected = selSet.has(seatId);
      const isPreview = seatId === previewSeat;
      const isOccupied = occSet.has(seatId);
      const inZone = isBestViewZoneSeat(seatId);

      let mat;
      if (isSeatPov && !isPulledBack) {
        mat = isSelected ? seatMaterialMap.seatPovFrontSelected : seatMaterialMap.seatPovFront;
      } else if (isPreview) {
        mat = seatMaterialMap.previewHall;
      } else if (isSelected) {
        mat = seatMaterialMap.selectedHall;
      } else if (isOccupied) {
        mat = seatMaterialMap.occupiedHall;
      } else if (inZone) {
        mat = seatMaterialMap.bestHall;
      } else {
        mat = seatMaterialMap.availableHall;
      }

      cushion.material = mat;
      back.material = mat;
      headrest.material = mat;
    }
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

  function applySceneState({
    mode = 'seat',
    movieTitle = '',
    movieDimension = '2D',
    screenImageUrl = null,
    occupiedSeats = [],
    selectedSeats = [],
    previewSeat = 'E6',
    onReady,
  }) {
    syncScreenTexture({ movieTitle, movieDimension, screenImageUrl, onReady });
    lastSceneState = { mode, occupiedSeats, selectedSeats, previewSeat };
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

    // Look vector pointing along -Z tilted by yaw & pitch
    const lookDir = new THREE.Vector3(
      Math.sin(camPose.yaw) * Math.cos(camPose.pitch),
      Math.sin(camPose.pitch),
      -Math.cos(camPose.yaw) * Math.cos(camPose.pitch)
    );
    camera.lookAt(
      camPose.eye.x + lookDir.x * 8,
      camPose.eye.y + lookDir.y * 8,
      camPose.eye.z + lookDir.z * 8
    );

    renderer.render(scene, camera);

    const corners = [
      new THREE.Vector3(-7.0, 7.45, 0.93),
      new THREE.Vector3(7.0, 7.45, 0.93),
      new THREE.Vector3(-7.0, 1.65, 0.93),
      new THREE.Vector3(7.0, 1.65, 0.93),
    ];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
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

  function renderFrame({ mode, seatId, orbitYaw, orbitPitch, orbitZoom, lookYaw, lookPitch, lookZoom }) {
    const pose =
      mode === 'hall'
        ? getHallCameraPose(orbitYaw, orbitPitch, orbitZoom)
        : getSeatCameraPose(seatId, lookYaw, lookPitch, lookZoom);
    return renderPose(pose);
  }

  const raycaster = new THREE.Raycaster();
  function pickSeatAtClientPoint(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(clickableTargets, false);
    for (const hit of hits) {
      if (hit.object?.visible && hit.object?.parent?.visible && hit.object?.userData?.seatId) {
        return hit.object.userData.seatId;
      }
    }
    return null;
  }

  function dispose() {
    backGeo.dispose();
    cushionGeo.dispose();
    headrestGeo.dispose();
    armGeo.dispose();
    screenGeo.dispose();
    curtainGeo.dispose();
    viewerLapGeo.dispose();
    viewerTorsoGeo.dispose();
    viewerShouldersGeo.dispose();
    viewerNeckGeo.dispose();
    viewerHeadGeo.dispose();
    viewerArmGeo.dispose();
    viewerHaloGeo.dispose();
    sightlineGeo.dispose();
    Object.values(seatMaterialMap).forEach((m) => m.dispose());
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
    disposableTextures.forEach((t) => t.dispose());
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
