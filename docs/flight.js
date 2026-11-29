import { GOOGLE_MAPS_BROWSER_KEY } from "./config.js";

const byId = (id) => document.getElementById(id);
const simulator = byId("simulator");
const globe = byId("globe");
const launch = byId("launch");
const settings = byId("map-settings");
const settingsMessage = byId("settings-message");
const loadNote = byId("load-note");

const landmarks = [
  { id: "downtown", name: "Downtown", location: "市中心", point: [-83.0000, 39.9612], labelHeight: 200,
    view: { lon: -83.0210, lat: 39.9550, altitude: 465, heading: 70, pitch: -17 } },
  { id: "river", name: "Scioto Mile", location: "河滨步道", point: [-83.0074, 39.9586], labelHeight: 35,
    view: { lon: -83.0152, lat: 39.9508, altitude: 270, heading: 41, pitch: -18 } },
  { id: "stadium", name: "Ohio Stadium", location: "俄州大", point: [-83.0198, 40.0017], labelHeight: 75,
    view: { lon: -83.0278, lat: 39.9936, altitude: 280, heading: 37, pitch: -18 } },
  { id: "village", name: "German Village", location: "历史街区", point: [-82.9968, 39.9453], labelHeight: 32,
    view: { lon: -83.0127, lat: 39.9389, altitude: 295, heading: 63, pitch: -17 } }
];
const area = { west: -83.22, south: 39.80, east: -82.78, north: 40.19 };
const mapLayers = [
  { file: "ohio-overview.webp", bounds: [area.west, area.south, area.east, area.north] },
  { file: "columbus-core.webp", bounds: [-83.053, 39.930, -82.952, 40.034] },
  { file: "downtown.webp", bounds: [-83.026, 39.946, -82.980, 39.988] }
];
const home = landmarks[0];
const air = { ...home.view };
const velocity = { east: 0, north: 0, up: 0 };
const heldKeys = new Set();
const touchKeys = new Map();
const flightCodes = new Set([
  "KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyE", "KeyQ", "ShiftLeft", "ShiftRight",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"
]);
const googleGround = 207;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const cardinal = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
let viewer;
let buildingLayer;
let photorealTiles;
let mapRequest = 0;
let ready = false;
let flying = false;
let flyingTo;
let draggedPointer;
let lastFrame;
let lastHud = 0;
let lastHeightCheck = 0;
let localFloor = 55;
let toastTimer;
let activeLandmark = home.id;

for (const landmark of landmarks) {
  const button = document.createElement("button");
  button.className = "destination";
  button.type = "button";
  button.disabled = true;
  button.dataset.destination = landmark.id;
  button.setAttribute("aria-pressed", String(landmark.id === home.id));
  const diamond = document.createElement("span");
  diamond.className = "diamond";
  diamond.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  name.textContent = landmark.name;
  const location = document.createElement("small");
  location.textContent = landmark.location;
  button.append(diamond, name, location);
  button.addEventListener("click", () => travelTo(landmark));
  byId("destinations").append(button);

  const marker = document.createElement("div");
  marker.className = "marker";
  marker.textContent = landmark.name;
  marker.hidden = true;
  byId("markers").append(marker);
  landmark.marker = marker;
}

function setStatus(state, label) {
  byId("mode").dataset.state = state;
  byId("mode").lastElementChild.textContent = label;
}

function toast(text) {
  const element = byId("toast");
  element.textContent = text;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { element.hidden = true; }, 3200);
}

function clearInput() {
  heldKeys.clear();
  touchKeys.clear();
  draggedPointer = undefined;
}

function setFlying(value) {
  if (!ready) return;
  flying = value;
  simulator.classList.toggle("flying", value);
  if (!value) {
    clearInput();
    flyingTo = undefined;
    Object.assign(velocity, { east: 0, north: 0, up: 0 });
    launch.focus({ preventScroll: true });
  } else {
    viewer.scene.canvas.focus({ preventScroll: true });
  }
}

function selectLandmark(id) {
  activeLandmark = id;
  for (const button of byId("destinations").children) {
    button.setAttribute("aria-pressed", String(button.dataset.destination === id));
  }
}

function travelTo(landmark) {
  if (!ready) return;
  setFlying(true);
  clearInput();
  selectLandmark(landmark.id);
  localFloor = 55;
  lastHeightCheck = 0;
  Object.assign(velocity, { east: 0, north: 0, up: 0 });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    Object.assign(air, landmark.view);
    flyingTo = undefined;
    updateCamera();
  } else {
    flyingTo = { start: performance.now(), from: { ...air }, to: landmark.view };
  }
  toast(landmark.name);
}

function updateCamera() {
  const C = window.Cesium;
  const height = air.altitude + (photorealTiles ? googleGround : 0);
  viewer.camera.setView({
    destination: C.Cartesian3.fromDegrees(air.lon, air.lat, height),
    orientation: { heading: C.Math.toRadians(air.heading), pitch: C.Math.toRadians(air.pitch), roll: 0 }
  });
  viewer.scene.requestRender();
}

function setHud() {
  const heading = (Math.round(air.heading) + 360) % 360;
  byId("speed").value = Math.round(Math.hypot(velocity.east, velocity.north, velocity.up) * 3.6);
  byId("altitude").value = Math.round(air.altitude);
  byId("heading").value = `${String(heading).padStart(3, "0")}°`;
  byId("cardinal").textContent = cardinal[Math.round(heading / 45) % 8];
  byId("coordinates").textContent = `${air.lat.toFixed(3)}°N · ${Math.abs(air.lon).toFixed(3)}°W`;
  const position = byId("mini-position");
  const bounds = mapLayers[0].bounds;
  position.style.left = `${clamp((air.lon - bounds[0]) / (bounds[2] - bounds[0]), .03, .97) * 100}%`;
  position.style.top = `${clamp((bounds[3] - air.lat) / (bounds[3] - bounds[1]), .07, .93) * 100}%`;
  position.style.transform = `rotate(${heading}deg)`;
}

function drawLandmarks() {
  if (photorealTiles) return;
  const C = window.Cesium;
  const { camera, scene } = viewer;
  for (const landmark of landmarks) {
    const location = C.Cartesian3.fromDegrees(...landmark.point, landmark.labelHeight);
    const relative = C.Cartesian3.subtract(location, camera.positionWC, new C.Cartesian3());
    const ahead = C.Cartesian3.dot(camera.directionWC, relative);
    const screen = ahead > 100 && ahead < 14000
      ? C.SceneTransforms.worldToWindowCoordinates(scene, location)
      : undefined;
    const visible = screen && screen.x > (flying ? 10 : Math.min(425, innerWidth * .49))
      && screen.x < globe.clientWidth - 15 && screen.y > 78 && screen.y < globe.clientHeight - 190;
    landmark.marker.hidden = !visible;
    if (visible) {
      landmark.marker.style.display = "flex";
      landmark.marker.style.left = `${screen.x}px`;
      landmark.marker.style.top = `${screen.y}px`;
    }
  }
}

function input(...codes) {
  return codes.some((code) => heldKeys.has(code) || Array.from(touchKeys.values()).includes(code));
}

function updateFlight(now) {
  const dt = Math.min((now - (lastFrame ?? now)) / 1000, .05);
  lastFrame = now;

  if (flying && !settings.open) {
    const boost = input("ShiftLeft", "ShiftRight");
    const forward = Number(input("KeyW", "ArrowUp")) - Number(input("KeyS", "ArrowDown"));
    const strafe = Number(input("KeyD", "ArrowRight")) - Number(input("KeyA", "ArrowLeft"));
    const climb = Number(input("Space", "KeyE")) - Number(input("KeyQ"));
    const moving = forward || strafe || climb;
    simulator.classList.toggle("boosting", Boolean(boost && moving));

    if (moving || flyingTo) {
      if (moving) {
        flyingTo = undefined;
        if (activeLandmark !== undefined) selectLandmark(undefined);
      } else {
        const { start, from, to } = flyingTo;
        const progress = clamp((now - start) / 1050, 0, 1);
        const blend = progress * progress * (3 - 2 * progress);
        for (const property of ["lon", "lat", "altitude", "pitch"]) {
          air[property] = from[property] + (to[property] - from[property]) * blend;
        }
        const turn = (to.heading - from.heading + 540) % 360 - 180;
        air.heading = (from.heading + turn * blend + 360) % 360;
        updateCamera();
        if (progress === 1) flyingTo = undefined;
      }
    }

    if (!flyingTo) {
      const radians = air.heading * Math.PI / 180;
      const topSpeed = boost ? 230 : 75;
      const diagonal = Math.max(1, Math.hypot(forward, strafe));
      const smooth = 1 - Math.exp(-dt * 6);
      const east = (forward * Math.sin(radians) + strafe * Math.cos(radians)) * topSpeed / diagonal;
      const north = (forward * Math.cos(radians) - strafe * Math.sin(radians)) * topSpeed / diagonal;
      velocity.east += (east - velocity.east) * smooth;
      velocity.north += (north - velocity.north) * smooth;
      velocity.up += (climb * (boost ? 124 : 55) - velocity.up) * smooth;
      if (Math.hypot(velocity.east, velocity.north, velocity.up) > .08) {
        const lon = air.lon + velocity.east * dt / (111320 * Math.cos(air.lat * Math.PI / 180));
        const lat = air.lat + velocity.north * dt / 111320;
        air.lon = clamp(lon, area.west + .003, area.east - .003);
        air.lat = clamp(lat, area.south + .003, area.north - .003);
        if (air.lon !== lon) velocity.east = 0;
        if (air.lat !== lat) velocity.north = 0;
        const altitude = air.altitude + velocity.up * dt;
        air.altitude = clamp(altitude, localFloor, 2900);
        if (air.altitude !== altitude) velocity.up = 0;
        updateCamera();
      }
    }
  } else {
    simulator.classList.remove("boosting");
  }

  if (photorealTiles && flying && !settings.open && !flyingTo && now - lastHeightCheck > 350) {
    lastHeightCheck = now;
    const C = window.Cesium;
    const sampled = viewer.scene.sampleHeightSupported
      ? viewer.scene.sampleHeight(C.Cartographic.fromDegrees(air.lon, air.lat))
      : undefined;
    localFloor = Number.isFinite(sampled) ? clamp(sampled - googleGround + 27, 55, 420) : 55;
    if (air.altitude < localFloor) {
      air.altitude = localFloor;
      updateCamera();
    }
  }

  if (now - lastHud > 70) {
    lastHud = now;
    setHud();
    drawLandmarks();
  }
  requestAnimationFrame(updateFlight);
}

function setupInput() {
  const canvas = viewer.scene.canvas;
  canvas.tabIndex = 0;

  window.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || settings.open) return;
    if (event.code === "Escape" && flying) {
      setFlying(false);
      return;
    }
    if (!flying || !flightCodes.has(event.code) || event.target.closest?.("button, input, a")) return;
    event.preventDefault();
    heldKeys.add(event.code);
  });
  window.addEventListener("keyup", (event) => heldKeys.delete(event.code));
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clearInput(); });

  canvas.addEventListener("pointerdown", (event) => {
    if (!flying || event.button !== 0 || draggedPointer) return;
    canvas.setPointerCapture(event.pointerId);
    draggedPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    flyingTo = undefined;
    event.preventDefault();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (draggedPointer?.id !== event.pointerId) return;
    const dx = event.clientX - draggedPointer.x;
    const dy = event.clientY - draggedPointer.y;
    draggedPointer.x = event.clientX;
    draggedPointer.y = event.clientY;
    air.heading = (air.heading + dx * .21 + 3600) % 360;
    air.pitch = clamp(air.pitch - dy * .18, -83, 42);
    updateCamera();
  });
  canvas.addEventListener("lostpointercapture", (event) => {
    if (draggedPointer?.id === event.pointerId) draggedPointer = undefined;
  });

  for (const button of document.querySelectorAll("[data-hold]")) {
    button.addEventListener("pointerdown", (event) => {
      if (!flying) return;
      button.setPointerCapture(event.pointerId);
      touchKeys.set(event.pointerId, button.dataset.hold);
      event.preventDefault();
    });
    button.addEventListener("lostpointercapture", (event) => touchKeys.delete(event.pointerId));
  }
}

function setRenderMode(tiles) {
  const scene = viewer.scene;
  if (photorealTiles && photorealTiles !== tiles) scene.primitives.remove(photorealTiles);
  photorealTiles = tiles;
  localFloor = 55;
  if (buildingLayer) buildingLayer.show = !tiles;
  scene.globe.show = !tiles;
  simulator.classList.toggle("photoreal-mode", Boolean(tiles));
  setStatus("ready", tiles ? "Google 实景 3D" : "航拍 + 3D 建筑");
  updateCamera();
}

async function loadPhotoreal(key, fromSettings) {
  const C = window.Cesium;
  const request = ++mapRequest;
  const button = byId("load-photoreal");
  if (photorealTiles) setRenderMode(undefined);
  button.disabled = true;
  settingsMessage.textContent = "正在连接 Google Map Tiles…";
  let tiles;
  let timeout;
  let changedMode = false;
  try {
    const creation = C.createGooglePhotorealistic3DTileset(
      { key, onlyUsingWithGoogleGeocoder: true },
      { maximumScreenSpaceError: 24, showCreditsOnScreen: true, cacheBytes: 192 * 1024 * 1024 }
    ).then((value) => {
      if (request === mapRequest) return value;
      value.destroy();
      return undefined;
    });
    tiles = await Promise.race([
      creation,
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error("timeout")), 18000); })
    ]);
    if (!tiles) return;
    if (request !== mapRequest) {
      tiles.destroy();
      return;
    }
    clearTimeout(timeout);
    const firstFrame = new Promise((resolve, reject) => {
      let removeReady;
      let removeError;
      const settle = (done) => {
        removeReady();
        removeError();
        done();
      };
      removeReady = tiles.initialTilesLoaded.addEventListener(() => settle(resolve));
      removeError = tiles.tileFailed.addEventListener(() => {
        if (!tiles.tilesLoaded) settle(() => reject(new Error("tile")));
      });
      timeout = setTimeout(() => settle(() => reject(new Error("timeout"))), 20000);
    });
    viewer.scene.primitives.add(tiles);
    setRenderMode(tiles);
    changedMode = true;
    await firstFrame;
    if (request !== mapRequest) return;
    settingsMessage.textContent = "";
    byId("google-key").value = "";
    if (fromSettings && settings.open) settings.close();
    toast("Google 实景 3D 已加载");
  } catch {
    if (request !== mapRequest) return;
    if (changedMode) setRenderMode(undefined);
    ++mapRequest;
    settingsMessage.textContent = "实景地图连接失败。请检查 API Key、Map Tiles API、结算与网站来源限制。";
    toast("实景服务暂不可用，已保留航拍模式");
  } finally {
    clearTimeout(timeout);
    button.disabled = false;
  }
}

async function addBuildings() {
  const C = window.Cesium;
  const response = await fetch("./assets/buildings.json");
  if (!response.ok) throw new Error("Missing buildings");
  const shapes = await response.json();
  const polygon = (ring) => C.Cartesian3.fromDegreesArray(ring.slice(0, -1).flat());
  const colors = ["#a9afa9", "#a6a7a1", "#b8b9af", "#c0b9a9", "#a1a5a7", "#a8a499"].map((color) =>
    C.ColorGeometryInstanceAttribute.fromColor(C.Color.fromCssColorString(color))
  );
  const instances = shapes.map(([height, rings], index) => new C.GeometryInstance({
    geometry: new C.PolygonGeometry({
      polygonHierarchy: new C.PolygonHierarchy(
        polygon(rings[0]),
        rings.slice(1).filter((ring) => ring.length >= 4).map((ring) => new C.PolygonHierarchy(polygon(ring)))
      ),
      height,
      extrudedHeight: .1,
      vertexFormat: C.PerInstanceColorAppearance.VERTEX_FORMAT
    }),
    attributes: { color: colors[index % colors.length] }
  }));
  buildingLayer = viewer.scene.primitives.add(new C.Primitive({
    geometryInstances: instances,
    appearance: new C.PerInstanceColorAppearance({ closed: true, translucent: false }),
    allowPicking: false,
    show: !photorealTiles
  }));
  viewer.scene.requestRender();
}

async function initialize() {
  const C = window.Cesium;
  if (!C) throw new Error("Missing Cesium");
  viewer = new C.Viewer(globe, {
    baseLayer: false,
    animation: false,
    baseLayerPicker: false,
    fullscreenButton: false,
    geocoder: false,
    homeButton: false,
    infoBox: false,
    navigationHelpButton: false,
    sceneModePicker: false,
    selectionIndicator: false,
    timeline: false,
    skyBox: false,
    creditContainer: byId("cesium-credits"),
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    msaaSamples: 2
  });
  const scene = viewer.scene;
  scene.screenSpaceCameraController.enableInputs = false;
  scene.backgroundColor = C.Color.fromCssColorString("#a8bcc3");
  scene.globe.baseColor = C.Color.fromCssColorString("#556b50");
  scene.globe.depthTestAgainstTerrain = true;
  scene.globe.maximumScreenSpaceError = 2;
  scene.renderError.addEventListener(() => {
    clearInput();
    if (flying) setFlying(false);
    ready = false;
    simulator.classList.remove("map-ready");
    launch.disabled = true;
    for (const button of byId("destinations").children) button.disabled = true;
    setStatus("error", "地图渲染中断");
    loadNote.textContent = "3D 地图渲染中断。请启用硬件加速后刷新页面。";
  });
  viewer.clock.currentTime = C.JulianDate.fromIso8601("2025-07-15T17:30:00Z");
  viewer.clock.shouldAnimate = false;
  updateCamera();

  const providers = await Promise.all(mapLayers.map(({ file, bounds }) =>
    C.SingleTileImageryProvider.fromUrl(`./assets/${file}`, { rectangle: C.Rectangle.fromDegrees(...bounds) })
  ));
  for (const provider of providers) viewer.imageryLayers.addImageryProvider(provider);
  await addBuildings();
  await new Promise((resolve) => {
    const finish = () => { clearTimeout(timer); remove(); resolve(); };
    const remove = scene.postRender.addEventListener(() => {
      if (scene.globe.tilesLoaded && buildingLayer.ready) finish();
    });
    const timer = setTimeout(finish, 3500);
    scene.requestRender();
  });
  ready = true;
  setRenderMode(undefined);
  simulator.classList.add("map-ready");
  loadNote.textContent = "";
  launch.disabled = false;
  for (const button of byId("destinations").children) button.disabled = false;
  setupInput();
  setHud();
  requestAnimationFrame(updateFlight);

  if (GOOGLE_MAPS_BROWSER_KEY.trim()) void loadPhotoreal(GOOGLE_MAPS_BROWSER_KEY.trim(), false);
}

launch.addEventListener("click", () => setFlying(true));
byId("reset").addEventListener("click", () => travelTo(home));
byId("map-button").addEventListener("click", () => {
  clearInput();
  Object.assign(velocity, { east: 0, north: 0, up: 0 });
  settings.showModal();
});
byId("close-settings").addEventListener("click", () => settings.close());
byId("aerial").addEventListener("click", () => {
  ++mapRequest;
  if (ready) setRenderMode(undefined);
  byId("google-key").value = "";
  settingsMessage.textContent = "";
  settings.close();
});
settings.addEventListener("close", () => {
  if (flying) viewer?.scene.canvas.focus({ preventScroll: true });
});

byId("map-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const key = byId("google-key").value.trim();
  if (!ready) {
    settingsMessage.textContent = "请等待飞行地图就绪。";
  } else if (!key) {
    settingsMessage.textContent = "请输入 Google Maps 浏览器 API Key。";
    byId("google-key").focus();
  } else {
    void loadPhotoreal(key, true);
  }
});

const fullscreen = byId("fullscreen");
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await simulator.requestFullscreen();
  } catch {
    toast("当前浏览器无法进入全屏");
  }
});
document.addEventListener("fullscreenchange", () => {
  fullscreen.setAttribute("aria-label", document.fullscreenElement ? "退出全屏" : "进入全屏");
});

function start() {
  initialize().catch((error) => {
    console.error("Columbus flight initialization failed", error);
    setStatus("error", "3D 地图无法加载");
    loadNote.textContent = "请使用支持 WebGL 的浏览器，并通过 HTTP 或 GitHub Pages 打开。";
  });
}

if (document.readyState === "complete") start();
else window.addEventListener("load", start, { once: true });
