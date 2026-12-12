import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BlueprintResult, LightingSystem } from '../mansion/types';

export type CameraPreset = 'hero' | 'front' | 'top' | 'subfloor';
export type LayerFilter = 'all' | 'foundation' | 'ground' | 'second' | 'roof' | 'automation';

interface MansionViewportProps {
  blueprint: BlueprintResult;
  lightingMode: LightingSystem;
  timeOfDay: number; // 0 .. 24000 Minecraft ticks
  doorTestActive: boolean;
  explodeAmount: number; // 0 .. 1
  layerFilter: LayerFilter;
  circuitXray: boolean;
  cameraPreset: CameraPreset;
  presetNonce: number;
}

function createVoxelTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  // Subtle voxel pixel-grain variation
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = ((x * 73856093) ^ (y * 19349663)) & 255;
      const delta = (n % 14) - 7;
      const v = 246 + delta;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x * 4, y * 4, 4, 4);
    }
  }

  // Crisp 1px architectural bevel seam
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

function createLampTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dcd4c4';
  ctx.fillRect(0, 0, size, size);

  // Redstone lamp lattice frame
  ctx.strokeStyle = '#4a3525';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, size);
  ctx.moveTo(size, 0);
  ctx.lineTo(0, size);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildExplorerAvatar(): {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
} {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.85 });

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), skinMat);
  head.position.y = 1.63;
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.48), hairMat);
  hair.position.y = 0.2;
  head.add(hair);
  group.add(head);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.26), shirtMat);
  torso.position.y = 1.06;
  torso.castShadow = true;
  group.add(torso);

  // Arms pivoted at shoulder
  const armGeo = new THREE.BoxGeometry(0.2, 0.64, 0.22);
  armGeo.translate(0, -0.26, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.35, 1.32, 0);
  leftArm.castShadow = true;
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.35, 1.32, 0);
  rightArm.castShadow = true;
  group.add(leftArm, rightArm);

  // Legs pivoted at hip
  const legGeo = new THREE.BoxGeometry(0.22, 0.72, 0.24);
  legGeo.translate(0, -0.36, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.12, 0.72, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.12, 0.72, 0);
  rightLeg.castShadow = true;
  group.add(leftLeg, rightLeg);

  return { group, leftArm, rightArm, leftLeg, rightLeg };
}

function getSkyColors(time: number): {
  sky: THREE.Color;
  sunIntensity: number;
  sunColor: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  isNight: boolean;
} {
  // Minecraft ticks: 0 = sunrise (6am), 6000 = noon, 12500 = sunset, 18000 = midnight
  const isNight = time >= 12500 || time < 500;
  const sky = new THREE.Color();
  const sunColor = new THREE.Color();
  const hemiSky = new THREE.Color();
  const hemiGround = new THREE.Color(0x1f2937);

  if (time < 2000) {
    // Dawn
    const t = time / 2000;
    sky.lerpColors(new THREE.Color(0x1e293b), new THREE.Color(0x7fb4e6), t);
    sunColor.lerpColors(new THREE.Color(0xfb923c), new THREE.Color(0xfff4d6), t);
    hemiSky.lerpColors(new THREE.Color(0x64748b), new THREE.Color(0xbae6fd), t);
    return { sky, sunIntensity: 0.5 + t * 1.1, sunColor, hemiSky, hemiGround, hemiIntensity: 0.45 + t * 0.35, isNight };
  }
  if (time < 11000) {
    // Day
    sky.set(0x8bc1eb);
    sunColor.set(0xfff6e3);
    hemiSky.set(0xc7e6ff);
    return { sky, sunIntensity: 1.65, sunColor, hemiSky, hemiGround, hemiIntensity: 0.8, isNight };
  }
  if (time < 13500) {
    // Sunset
    const t = (time - 11000) / 2500;
    sky.lerpColors(new THREE.Color(0x8bc1eb), new THREE.Color(0x172036), t);
    sunColor.lerpColors(new THREE.Color(0xfff4d6), new THREE.Color(0xf97316), t);
    hemiSky.lerpColors(new THREE.Color(0xc7e6fd), new THREE.Color(0x475569), t);
    return { sky, sunIntensity: 1.6 - t * 1.35, sunColor, hemiSky, hemiGround, hemiIntensity: 0.8 - t * 0.5, isNight };
  }
  // Night
  sky.set(0x0b1120);
  sunColor.set(0x93c5fd);
  hemiSky.set(0x1e293b);
  return { sky, sunIntensity: 0.25, sunColor, hemiSky, hemiGround, hemiIntensity: 0.28, isNight };
}

// Reusable math objects outside animation loop (zero GC)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetCamPos = new THREE.Vector3();
const _targetCtrl = new THREE.Vector3();

export const MansionViewport: React.FC<MansionViewportProps> = ({
  blueprint,
  lightingMode,
  timeOfDay,
  doorTestActive,
  explodeAmount,
  layerFilter,
  circuitXray,
  cameraPreset,
  presetNonce,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest props in refs so WebGL loop never tears down on UI state changes
  const propsRef = useRef({
    blueprint,
    lightingMode,
    timeOfDay,
    doorTestActive,
    explodeAmount,
    layerFilter,
    circuitXray,
    cameraPreset,
    presetNonce,
  });
  propsRef.current = {
    blueprint,
    lightingMode,
    timeOfDay,
    doorTestActive,
    explodeAmount,
    layerFilter,
    circuitXray,
    cameraPreset,
    presetNonce,
  };

  // Refs to trigger scene rebuilds & camera presets cleanly
  const rebuildFnRef = useRef<(() => void) | null>(null);
  const applyPresetFnRef = useRef<((preset: CameraPreset) => void) | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1120);
    scene.fog = new THREE.FogExp2(0x0b1120, 0.0085);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 400);
    camera.position.set(28, 22, 34);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Mandatory studio environment map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.45;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 10;
    controls.maxDistance = 85;
    controls.target.set(0, 4, 2);

    // Lighting rig: warm key sun + cool hemisphere fill + warm architectural light pools
    const hemiLight = new THREE.HemisphereLight(0xc7e6ff, 0x1f2937, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e0, 1.5);
    keyLight.position.set(26, 38, 24);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 110;
    const d = 28;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Interior & portico automated point light pools (turned on at night / occupancy)
    const foyerLight = new THREE.PointLight(0xffb703, 0, 22, 1.5);
    foyerLight.position.set(0, 7, 3);
    const porchLight = new THREE.PointLight(0xffb703, 0, 18, 1.6);
    porchLight.position.set(0, 3.5, 12);
    const gardenLight = new THREE.PointLight(0xffb703, 0, 16, 1.7);
    gardenLight.position.set(0, 2, 17);
    scene.add(foyerLight, porchLight, gardenLight);

    // Grounded expansive meadow skirt so estate sits naturally in world
    const meadowGeo = new THREE.CircleGeometry(140, 48);
    meadowGeo.rotateX(-Math.PI / 2);
    const meadowMat = new THREE.MeshStandardMaterial({
      color: 0x355427,
      roughness: 0.95,
      metalness: 0.0,
    });
    const meadowMesh = new THREE.Mesh(meadowGeo, meadowMat);
    meadowMesh.position.y = -1.52;
    meadowMesh.receiveShadow = true;
    scene.add(meadowMesh);

    // Procedural voxel textures
    const voxelTex = createVoxelTexture();
    const lampTex = createLampTexture();
    voxelTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    lampTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const boxGeo = new THREE.BoxGeometry(0.996, 0.996, 0.996);

    const opaqueMat = new THREE.MeshStandardMaterial({
      map: voxelTex,
      roughness: 0.78,
      metalness: 0.06,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93d5f5,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const lampOffMat = new THREE.MeshStandardMaterial({
      map: lampTex,
      color: 0x5c4732,
      roughness: 0.65,
      metalness: 0.15,
    });

    const lampOnMat = new THREE.MeshStandardMaterial({
      map: lampTex,
      color: 0xffe49e,
      emissive: 0xffa600,
      emissiveIntensity: 1.85,
      roughness: 0.3,
    });

    const automationMat = new THREE.MeshStandardMaterial({
      map: voxelTex,
      roughness: 0.4,
      metalness: 0.25,
      emissive: 0x1e1b4b,
      emissiveIntensity: 0.35,
    });

    const mansionGroup = new THREE.Group();
    scene.add(mansionGroup);

    // Dynamic door leaves group + explorer avatar
    const doorGroup = new THREE.Group();
    mansionGroup.add(doorGroup);

    const explorer = buildExplorerAvatar();
    explorer.group.visible = false;
    scene.add(explorer.group);

    // Proximity sensor ring indicator on front walkway
    const ringGeo = new THREE.RingGeometry(3.8, 4.05, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
    });
    const proximityRing = new THREE.Mesh(ringGeo, ringMat);
    proximityRing.visible = false;
    scene.add(proximityRing);

    // Mesh references for fast per-frame updates without recreating geometry
    interface VoxelInstances {
      opaqueMesh: THREE.InstancedMesh | null;
      opaqueData: BlueprintResult['voxels'];
      glassMesh: THREE.InstancedMesh | null;
      glassData: BlueprintResult['voxels'];
      interiorLampOffMesh: THREE.InstancedMesh | null;
      interiorLampOnMesh: THREE.InstancedMesh | null;
      interiorLampData: BlueprintResult['voxels'];
      exteriorLampOffMesh: THREE.InstancedMesh | null;
      exteriorLampOnMesh: THREE.InstancedMesh | null;
      exteriorLampData: BlueprintResult['voxels'];
      autoMesh: THREE.InstancedMesh | null;
      autoData: BlueprintResult['voxels'];
      doorLeftMeshes: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number }[];
      doorRightMeshes: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number }[];
      doorCenterMeshes: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number }[];
    }

    let instances: VoxelInstances = {
      opaqueMesh: null,
      opaqueData: [],
      glassMesh: null,
      glassData: [],
      interiorLampOffMesh: null,
      interiorLampOnMesh: null,
      interiorLampData: [],
      exteriorLampOffMesh: null,
      exteriorLampOnMesh: null,
      exteriorLampData: [],
      autoMesh: null,
      autoData: [],
      doorLeftMeshes: [],
      doorRightMeshes: [],
      doorCenterMeshes: [],
    };

    const layerOffsetY = (layer: string, explode: number): number => {
      if (explode <= 0.001) return 0;
      if (layer === 'ground') return explode * 3.5;
      if (layer === 'second') return explode * 8.0;
      if (layer === 'roof') return explode * 13.0;
      if (layer === 'automation') return explode * 0.5;
      return 0;
    };

    const isLayerVisible = (layer: string, filter: LayerFilter): boolean => {
      if (filter === 'all') return true;
      return layer === filter;
    };

    function clearInstancedGroup() {
      const toRemove = mansionGroup.children.filter((c) => c !== doorGroup);
      for (const obj of toRemove) {
        mansionGroup.remove(obj);
      }
      while (doorGroup.children.length > 0) {
        doorGroup.remove(doorGroup.children[0]);
      }
    }

    function rebuildVoxels() {
      clearInstancedGroup();
      const { blueprint: bp } = propsRef.current;

      const opaqueData: BlueprintResult['voxels'] = [];
      const glassData: BlueprintResult['voxels'] = [];
      const interiorLampData: BlueprintResult['voxels'] = [];
      const exteriorLampData: BlueprintResult['voxels'] = [];
      const autoData: BlueprintResult['voxels'] = [];
      const doorLeftMeshes: VoxelInstances['doorLeftMeshes'] = [];
      const doorRightMeshes: VoxelInstances['doorRightMeshes'] = [];
      const doorCenterMeshes: VoxelInstances['doorCenterMeshes'] = [];

      for (const v of bp.voxels) {
        if (v.isDoorLeaf) {
          const isGlass = v.mcBlock.includes('glass');
          const mat = isGlass
            ? glassMat
            : new THREE.MeshStandardMaterial({
                map: voxelTex,
                color: v.colorHex,
                roughness: 0.6,
                metalness: v.mcBlock.includes('iron') ? 0.65 : 0.1,
              });
          const mesh = new THREE.Mesh(boxGeo, mat);
          mesh.position.set(v.x, v.y, v.z);
          mesh.castShadow = !isGlass;
          mesh.receiveShadow = true;
          doorGroup.add(mesh);
          const item = { mesh, baseX: v.x, baseY: v.y, baseZ: v.z };
          if (v.doorSide === 'left') doorLeftMeshes.push(item);
          else if (v.doorSide === 'right') doorRightMeshes.push(item);
          else doorCenterMeshes.push(item);
        } else if (v.role === 'lamp' || v.role === 'lantern') {
          if (v.isExteriorLight) exteriorLampData.push(v);
          else interiorLampData.push(v);
        } else if (
          v.role === 'command_block' ||
          v.role === 'daylight_sensor' ||
          v.role === 'redstone_wire' ||
          v.role === 'piston' ||
          v.role === 'sculk_sensor'
        ) {
          autoData.push(v);
        } else if (v.role === 'glass') {
          glassData.push(v);
        } else {
          opaqueData.push(v);
        }
      }

      const makeInstanced = (
        list: BlueprintResult['voxels'],
        mat: THREE.Material,
        castShadow: boolean,
        usePerColor: boolean,
      ) => {
        if (list.length === 0) return null;
        const im = new THREE.InstancedMesh(boxGeo, mat, list.length);
        im.castShadow = castShadow;
        im.receiveShadow = true;
        im.frustumCulled = false;
        for (let i = 0; i < list.length; i++) {
          const v = list[i];
          _dummy.position.set(v.x, v.y, v.z);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          im.setMatrixAt(i, _dummy.matrix);
          if (usePerColor) {
            _color.setHex(v.colorHex);
            im.setColorAt(i, _color);
          }
        }
        im.instanceMatrix.needsUpdate = true;
        if (usePerColor && im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        mansionGroup.add(im);
        return im;
      };

      const opaqueMesh = makeInstanced(opaqueData, opaqueMat, true, true);
      const glassMesh = makeInstanced(glassData, glassMat, false, false);
      const interiorLampOffMesh = makeInstanced(interiorLampData, lampOffMat, true, false);
      const interiorLampOnMesh = makeInstanced(interiorLampData, lampOnMat, false, false);
      const exteriorLampOffMesh = makeInstanced(exteriorLampData, lampOffMat, true, false);
      const exteriorLampOnMesh = makeInstanced(exteriorLampData, lampOnMat, false, false);
      const autoMesh = makeInstanced(autoData, automationMat, false, true);

      // Position proximity ring & light pools cleanly for current mansion depth
      const doorZ = bp.doorOrigin.z;
      proximityRing.position.set(0, -0.45, doorZ);
      foyerLight.position.set(0, 6.5, Math.max(2, doorZ - 4));
      porchLight.position.set(0, 3.8, doorZ + 2);
      gardenLight.position.set(0, 2.2, doorZ + 6.5);

      instances = {
        opaqueMesh,
        opaqueData,
        glassMesh,
        glassData,
        interiorLampOffMesh,
        interiorLampOnMesh,
        interiorLampData,
        exteriorLampOffMesh,
        exteriorLampOnMesh,
        exteriorLampData,
        autoMesh,
        autoData,
        doorLeftMeshes,
        doorRightMeshes,
        doorCenterMeshes,
      };
    }

    // Smooth animation state
    const clock = new THREE.Clock();
    let frameId = 0;
    let running = false;
    let dampedExplode = 0;
    let dampedDoorOpen = 0;
    let explorerPhase = 0;
    let camTransitionActive = false;

    function applyCameraPreset(preset: CameraPreset) {
      const doorZ = propsRef.current.blueprint.doorOrigin.z;
      if (preset === 'hero') {
        _targetCamPos.set(27, 20, doorZ + 22);
        _targetCtrl.set(0, 4.5, 0);
      } else if (preset === 'front') {
        _targetCamPos.set(0, 7.5, doorZ + 24);
        _targetCtrl.set(0, 4.5, doorZ - 3);
      } else if (preset === 'top') {
        _targetCamPos.set(0, 42, 4);
        _targetCtrl.set(0, 2, 0);
      } else {
        // Subfloor automation view
        _targetCamPos.set(16, -6.5, doorZ + 12);
        _targetCtrl.set(0, -2, doorZ - 3);
      }
      camTransitionActive = true;
      wakeLoop();
    }

    const onControlsStart = () => {
      camTransitionActive = false;
    };
    controls.addEventListener('start', onControlsStart);

    rebuildFnRef.current = () => {
      rebuildVoxels();
      wakeLoop();
    };
    applyPresetFnRef.current = applyCameraPreset;

    rebuildVoxels();
    applyCameraPreset(propsRef.current.cameraPreset);

    const updateInstanceTransforms = (explodeVal: number, filter: LayerFilter, xray: boolean) => {
      opaqueMat.transparent = xray;
      opaqueMat.opacity = xray ? 0.24 : 1.0;
      opaqueMat.depthWrite = !xray;

      const updateList = (
        im: THREE.InstancedMesh | null,
        data: BlueprintResult['voxels'],
        scaleFactor = 1,
      ) => {
        if (!im) return;
        for (let i = 0; i < data.length; i++) {
          const v = data[i];
          const vis = isLayerVisible(v.layer, filter) && !(xray && v.role === 'roof');
          const yOff = layerOffsetY(v.layer, explodeVal);
          _dummy.position.set(v.x, v.y + yOff, v.z);
          _dummy.scale.setScalar(vis ? scaleFactor : 0.0001);
          _dummy.updateMatrix();
          im.setMatrixAt(i, _dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      };

      updateList(instances.opaqueMesh, instances.opaqueData);
      updateList(instances.glassMesh, instances.glassData);
      updateList(instances.interiorLampOffMesh, instances.interiorLampData);
      updateList(instances.interiorLampOnMesh, instances.interiorLampData, 1.01);
      updateList(instances.exteriorLampOffMesh, instances.exteriorLampData);
      updateList(instances.exteriorLampOnMesh, instances.exteriorLampData, 1.01);
      updateList(instances.autoMesh, instances.autoData, xray ? 1.06 : 1);
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepAndRender() {
      const dt = Math.min(clock.getDelta(), 0.05);
      const {
        timeOfDay: tod,
        lightingMode: lm,
        doorTestActive: dta,
        explodeAmount: expTarget,
        layerFilter: lf,
        circuitXray: xray,
        blueprint: bp,
      } = propsRef.current;

      let needsMoreFrames = false;

      // 1. Sky & Sun arc
      const skyState = getSkyColors(tod);
      (scene.background as THREE.Color).copy(skyState.sky);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(skyState.sky);
      }
      keyLight.intensity = skyState.sunIntensity;
      keyLight.color.copy(skyState.sunColor);
      hemiLight.color.copy(skyState.hemiSky);
      hemiLight.groundColor.copy(skyState.hemiGround);
      hemiLight.intensity = skyState.hemiIntensity;

      const sunAngle = ((tod - 0) / 24000) * Math.PI * 2;
      keyLight.position.set(
        Math.cos(sunAngle) * 34,
        Math.max(8, Math.sin(sunAngle) * 36),
        22,
      );

      // 2. Explorer approach simulation & automatic door kinematics
      const doorZ = bp.doorOrigin.z;
      if (dta) {
        explorer.group.visible = true;
        proximityRing.visible = true;
        explorerPhase = (explorerPhase + dt * 0.55) % (Math.PI * 2);
        // Walk from z = doorZ + 8 up to doorZ + 1.5 and back
        const walkZ = doorZ + 4.75 + Math.cos(explorerPhase) * 3.5;
        explorer.group.position.set(0, -0.5, walkZ);
        const walkDir = Math.sin(explorerPhase) >= 0 ? Math.PI : 0;
        explorer.group.rotation.y = walkDir;

        const stride = Math.sin(explorerPhase * 6) * 0.45;
        explorer.leftLeg.rotation.x = stride;
        explorer.rightLeg.rotation.x = -stride;
        explorer.leftArm.rotation.x = -stride * 0.8;
        explorer.rightArm.rotation.x = stride * 0.8;

        const dist = Math.abs(walkZ - doorZ);
        const triggered = dist <= 4.5;
        ringMat.color.setHex(triggered ? 0x22c55e : 0x38bdf8);
        ringMat.opacity = triggered ? 0.78 : 0.35;

        const doorTarget = triggered ? 1 : 0;
        dampedDoorOpen = THREE.MathUtils.damp(dampedDoorOpen, doorTarget, 9, dt);
        needsMoreFrames = true;
      } else {
        explorer.group.visible = false;
        proximityRing.visible = xray;
        ringMat.color.setHex(0x38bdf8);
        ringMat.opacity = 0.45;
        if (dampedDoorOpen > 0.005) {
          dampedDoorOpen = THREE.MathUtils.damp(dampedDoorOpen, 0, 9, dt);
          needsMoreFrames = true;
        } else {
          dampedDoorOpen = 0;
        }
      }

      // 3. Automatic Lighting activation logic
      const exteriorLit = skyState.isNight;
      const interiorLit =
        lm === 'sculk_occupancy' ? dta && dampedDoorOpen > 0.2 : skyState.isNight;

      if (instances.interiorLampOffMesh && instances.interiorLampOnMesh) {
        instances.interiorLampOffMesh.visible = !interiorLit;
        instances.interiorLampOnMesh.visible = interiorLit;
      }
      if (instances.exteriorLampOffMesh && instances.exteriorLampOnMesh) {
        instances.exteriorLampOffMesh.visible = !exteriorLit;
        instances.exteriorLampOnMesh.visible = exteriorLit;
      }

      foyerLight.intensity = interiorLit ? 38 : 0;
      porchLight.intensity = exteriorLit ? 26 : 0;
      gardenLight.intensity = exteriorLit ? 22 : 0;

      // 4. Exploded Layer & Door Leaf transforms
      if (Math.abs(dampedExplode - expTarget) > 0.002) {
        dampedExplode = THREE.MathUtils.damp(dampedExplode, expTarget, 7, dt);
        needsMoreFrames = true;
      } else {
        dampedExplode = expTarget;
      }

      updateInstanceTransforms(dampedExplode, lf, xray);

      const groundYOff = layerOffsetY('ground', dampedExplode);
      const showDoors = isLayerVisible('ground', lf);
      doorGroup.visible = showDoors;
      for (const item of instances.doorLeftMeshes) {
        item.mesh.position.set(
          item.baseX - dampedDoorOpen * 1.4,
          item.baseY + groundYOff,
          item.baseZ,
        );
      }
      for (const item of instances.doorRightMeshes) {
        item.mesh.position.set(
          item.baseX + dampedDoorOpen * 1.4,
          item.baseY + groundYOff,
          item.baseZ,
        );
      }
      for (const item of instances.doorCenterMeshes) {
        item.mesh.position.set(
          item.baseX,
          item.baseY + groundYOff + dampedDoorOpen * 2.8,
          item.baseZ,
        );
        item.mesh.scale.setScalar(Math.max(0.01, 1 - dampedDoorOpen * 0.92));
      }

      // 5. Camera Preset damping
      if (camTransitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetCtrl.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetCtrl.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetCtrl.z, 6, dt);

        if (
          camera.position.distanceTo(_targetCamPos) < 0.08 &&
          controls.target.distanceTo(_targetCtrl) < 0.08
        ) {
          camTransitionActive = false;
        } else {
          needsMoreFrames = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (needsMoreFrames) {
        if (isSoftwareGl) afterDraw(stepAndRender);
        else frameId = requestAnimationFrame(stepAndRender);
      } else {
        running = false;
      }
    }

    function wakeLoop() {
      if (running) return;
      running = true;
      clock.getDelta(); // reset delta spike after idle
      if (isSoftwareGl) {
        frameId = requestAnimationFrame(stepAndRender);
      } else {
        frameId = requestAnimationFrame(stepAndRender);
      }
    }

    wakeLoopRef.current = wakeLoop;
    controls.addEventListener('change', wakeLoop);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      wakeLoop();
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      wakeLoop();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Initial render
    wakeLoop();

    return () => {
      running = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', wakeLoop);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      boxGeo.dispose();
      meadowGeo.dispose();
      ringGeo.dispose();
      voxelTex.dispose();
      lampTex.dispose();
      opaqueMat.dispose();
      glassMat.dispose();
      lampOffMat.dispose();
      lampOnMat.dispose();
      automationMat.dispose();
      meadowMat.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Trigger voxel rebuild when blueprint changes
  useEffect(() => {
    rebuildFnRef.current?.();
  }, [blueprint]);

  // Trigger camera preset when clicked
  useEffect(() => {
    if (presetNonce > 0) {
      applyPresetFnRef.current?.(cameraPreset);
    }
  }, [cameraPreset, presetNonce]);

  // Wake render loop when simulation parameters change
  useEffect(() => {
    wakeLoopRef.current?.();
  }, [lightingMode, timeOfDay, doorTestActive, explodeAmount, layerFilter, circuitXray]);

  return (
    <div className="relative h-full w-full bg-[#0b1120]">
      <div ref={mountRef} className="h-full w-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b1120]/90 text-slate-200">
          <div className="max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6 text-center">
            <h2 className="font-display text-lg font-semibold">3D Viewport Suspended</h2>
            <p className="mt-2 text-sm text-slate-400">
              WebGL context was interrupted. You can still export all Minecraft commands and the
              datapack from the Command Suite.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
