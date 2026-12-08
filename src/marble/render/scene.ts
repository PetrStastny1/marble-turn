// The Three.js scene of Marble Turn (BRIEF §9.1, §9.3, §9.4): the glass cube with its grooves, holes, traps and
// marbles, a fixed camera and two lights. It shows what it is told and renders only when asked (render on demand);
// timing lives in motion.ts and the game in ../index.ts.
//
// Body coordinates are those of the rules (src/marble/logic/geometry.ts): the cube spans [0, size]³, one unit is one
// cell. The body group turns about the cube's centre, which is the world origin.

import {
  BackSide,
  CanvasTexture,
  CircleGeometry,
  Color as ThreeColor,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { BufferGeometry, Material } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Viewport } from '../../game/contract.ts'
import { cellCentre, grooveCells, readCell } from '../logic/geometry.ts'
import type { CellId, Matrix, Vec } from '../logic/geometry.ts'
import { colors } from '../logic/rules.ts'
import type { Board, Color } from '../logic/rules.ts'

/** Distance of a groove's centre line above the glass, in cells. */
export const tubeLift = 0.09
/** Distance of a marble's centre above the glass: it rides on the groove, just clear of the glass. */
export const marbleLift = 0.34
const tubeRadius = 0.09
const marbleRadius = 0.32
const outlineWidth = 0.04
const glassRounding = 0.12
/** The floor's tint at full strength (BRIEF §9.3). */
const floorOpacity = 0.3

export const palette = {
  glass: '#ffffff',
  tube: '#5468d4',
  red: '#ff4d5e',
  blue: '#2e7cf6',
  yellow: '#ffc21a',
  trap: '#1b1f2a',
  trapRim: '#6b4eff',
  floor: '#5b8cff',
  tile: '#ffffff',
  outline: '#ffffff',
  shadow: '#3a3f7a',
  pedestal: '#ffffff',
  pedestalBand: '#ffc9d4',
} as const

/**
 * The stand under the cube (BRIEF §9.3), in cells: its top lies just under the marbles on the floor, its radius is a
 * share of the cube's size. It is drawn first and writes no depth, so a turning cube is never cut by it.
 */
const pedestal = { gap: 0.72, radius: 0.42, height: 0.3 }

/** The lighter drawing on a marble and the symbol in its hole (BRIEF §9.1, colour blindness). */
export const marbleMarks: Readonly<Record<Color, { light: string; hole: 'full' | 'bar' | 'dot' }>> = {
  red: { light: '#ff4d5e', hole: 'full' },
  blue: { light: '#9cc3ff', hole: 'bar' },
  yellow: { light: '#fff1b8', hole: 'dot' },
}

const fieldOfView = 30
/** The camera looks at the centre from +z turned 30° to the right and 28° up (BRIEF §9.4). */
const viewDirection = new Vector3(
  Math.sin((30 * Math.PI) / 180) * Math.cos((28 * Math.PI) / 180),
  Math.sin((28 * Math.PI) / 180),
  Math.cos((30 * Math.PI) / 180) * Math.cos((28 * Math.PI) / 180),
)

/** The HUD strips the body area leaves free (BRIEF §9.4). */
export const hudStrip = { portrait: 64, landscape: 72 }
/** The on-screen arrows and their distance from the body's circumscribed circle (BRIEF §4). */
export const arrowSize = 56
export const arrowGap = 4
const edgeMargin = 4
/** The body's largest share of the shorter side of its area; the rest is the arrows' room (BRIEF §9.4). */
const largestShare = 0.85

/** Where the body sits on the screen, in CSS px of the host: the centre and the radius of its circumscribed sphere. */
export interface BodyLayout {
  orientation: 'portrait' | 'landscape'
  centreX: number
  centreY: number
  radius: number
}

/** Objects of layer 1 are drawn after the glass and the grooves, which can never hide them (BRIEF §9.3). */
const marksLayer = 1

function vector([x, y, z]: Vec): Vector3 {
  return new Vector3(x, y, z)
}

/** The rotation of the rules as a quaternion. */
export function quaternionOf(rotation: Matrix): Quaternion {
  const [a, b, c] = rotation
  const matrix = new Matrix4().set(a[0], a[1], a[2], 0, b[0], b[1], b[2], 0, c[0], c[1], c[2], 0, 0, 0, 0, 1)
  return new Quaternion().setFromRotationMatrix(matrix)
}

/** A placement whose local x, y and z axes point along `x`, `y` and `x × y`. */
function placement(position: Vector3, x: Vector3, y: Vector3, scale = 1): Matrix4 {
  const z = new Vector3().crossVectors(x, y)
  return new Matrix4().makeBasis(x, y, z).scale(new Vector3(scale, scale, scale)).setPosition(position)
}

/** A placement flat on a cell's face: local z along the normal, local x along a fixed axis of the face. */
function flatOn(normal: Vec, position: Vector3): Matrix4 {
  const along: Vector3 = normal[0] !== 0 ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0)
  const n = vector(normal)
  return placement(position, along, new Vector3().crossVectors(n, along))
}

/** Resting point of a mark (`lift` above the glass) or of a marble on a cell. */
export function pointOn(cell: CellId, lift: number): Vector3 {
  return vector(cellCentre(cell)).addScaledVector(vector(readCell(cell).normal), lift)
}

function canvasTexture(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D is not available')
  paint(context)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** The marble's colour with its lighter drawing: a band around blue, dots on yellow, red plain. */
function marbleTexture(color: Color): CanvasTexture {
  return canvasTexture(128, 64, (context) => {
    context.fillStyle = palette[color]
    context.fillRect(0, 0, 128, 64)
    context.fillStyle = marbleMarks[color].light
    if (marbleMarks[color].hole === 'bar') context.fillRect(0, 26, 128, 12)
    if (marbleMarks[color].hole === 'dot') {
      for (const x of [32, 96]) {
        context.beginPath()
        context.ellipse(x, 32, 9, 12, 0, 0, Math.PI * 2)
        context.fill()
      }
    }
  })
}

export interface MarbleLook {
  jump?: boolean
  scale?: number
  spin?: number
}

/** The swirl in a trap: violet arms on a transparent ground, turned by `setVortex`. */
function vortexTexture(): CanvasTexture {
  const texture = canvasTexture(128, 128, (context) => {
    context.strokeStyle = palette.trapRim
    context.lineWidth = 7
    context.lineCap = 'round'
    for (let arm = 0; arm < 3; arm++) {
      context.globalAlpha = 0.55
      context.beginPath()
      for (let step = 0; step <= 24; step++) {
        const share = step / 24
        const angle = (arm * 2 * Math.PI) / 3 + share * 2.4
        const radius = 8 + share * 50
        const x = 64 + radius * Math.cos(angle)
        const y = 64 + radius * Math.sin(angle)
        if (step === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      }
      context.stroke()
    }
  })
  texture.center.set(0.5, 0.5)
  return texture
}

const confettiPieces = 24
const confettiFlightS = 0.9

export interface MarbleScene {
  readonly canvas: HTMLCanvasElement
  /**
   * Places the body for `viewport` and returns where it is on the screen: by default in the game's area beside the
   * HUD (BRIEF §9.4); `place` puts it elsewhere, e.g. beside the title.
   */
  resize(viewport: Viewport, place?: (width: number, height: number) => BodyLayout): BodyLayout
  /** Builds the grooves, holes, traps and marbles of a level and removes those of the previous level. */
  build(board: Board): void
  setRotation(rotation: Quaternion): void
  /** Tints the floor: the face with normal `to` at `mix` (0–1), the face with normal `from` at `1 − mix`. */
  setFloor(from: Vec, to: Vec, mix: number): void
  /** Grooves on the ceiling (the face with normal `−gravity`) fade, they cross the view of the floor (§9.3). */
  setCeiling(gravity: Vec): void
  /**
   * Moves a marble to `position` (body coordinates) and turns it by the distance it rolled; `undefined` hides it.
   * `jump` places it without rolling, e.g. at the start of a level. `scale` shrinks it and `spin` turns it about the
   * face normal by that angle on top of its rolling, both for sinking and falling.
   */
  placeMarble(color: Color, position: Vector3 | undefined, look?: MarbleLook): void
  /** A filled hole shows the full colour of its marble (BRIEF §8, sinking). */
  setHoleFilled(color: Color, filled: boolean): void
  /** The ring of light that spreads from a hole, at `progress` 0–1; outside that range it is hidden. */
  setHoleLight(color: Color, progress: number): void
  /** Violet glow around the traps (`only`: one of them) at `strength` 0–1: the flash of level 3, the pulse of a fall. */
  setTrapGlow(strength: number, only?: CellId): void
  /** Turns the swirl in every trap to `angle` (BRIEF §9.3). */
  setVortex(angle: number): void
  /** Scales the whole body about its centre: the settle after a turn, the appearance at the start of a level. */
  setBodyScale(scale: number): void
  /** Fades the whole scene, 0 (invisible) to 1. */
  setOpacity(opacity: number): void
  /** Darkens the scene by 20 % at `amount` 1 (a fall into a trap). */
  setDim(amount: number): void
  /** Confetti in the colours of the level's marbles at `progress` 0–1 of its flight; outside that range it is hidden. */
  setConfetti(progress: number): void
  render(): void
  /** Draw calls of the last frame, for the e2e check of the budget (BRIEF §14: at most 30). */
  drawCalls(): number
  dispose(): void
}

export function createScene(): MarbleScene {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.autoClear = false
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement

  const scene = new Scene()
  const camera = new PerspectiveCamera(fieldOfView, 1, 0.1, 200)
  const hemisphere = new HemisphereLight('#ffffff', '#b8c4d6', 1.2)
  const sun = new DirectionalLight('#ffffff', 1.6)
  sun.position.set(3, 5, 4)
  for (const light of [hemisphere, sun]) {
    light.layers.enableAll()
    scene.add(light)
  }

  const pivot = new Group()
  const body = new Group()
  pivot.add(body)
  scene.add(pivot)

  // Everything created here is released in `dispose`; level objects also on every `build`.
  const shared: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(resource: T): T => {
    shared.push(resource)
    return resource
  }

  // The stand: a white disc with a soft coloured band round its side, so the cube does not float in the air.
  // Material groups of a cylinder: side, top, bottom (never seen, so it gets none and is not drawn).
  const stand = new Mesh(keep(new CylinderGeometry(1, 1.06, 1, 48)), [
    keep(new MeshStandardMaterial({ color: palette.pedestalBand, roughness: 0.6, depthWrite: false })),
    keep(
      new MeshStandardMaterial({
        color: palette.pedestal,
        emissive: palette.pedestal,
        emissiveIntensity: 0.35,
        roughness: 0.5,
        depthWrite: false,
      }),
    ),
  ])
  stand.renderOrder = -2
  scene.add(stand)

  const shadow = new Mesh(
    keep(new PlaneGeometry(1, 1)),
    keep(
      new MeshBasicMaterial({
        color: palette.shadow,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        alphaMap: keep(
          canvasTexture(64, 64, (context) => {
            const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
            gradient.addColorStop(0, '#ffffff')
            gradient.addColorStop(1, '#000000')
            context.fillStyle = gradient
            context.fillRect(0, 0, 64, 64)
          }),
        ),
      }),
    ),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.renderOrder = -1
  scene.add(shadow)

  const glassMaterial = keep(
    new MeshStandardMaterial({
      color: palette.glass,
      transparent: true,
      opacity: 0.16,
      roughness: 0.1,
      metalness: 0,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  const edgeMaterial = keep(
    new MeshBasicMaterial({ color: palette.glass, transparent: true, opacity: 0.85, depthWrite: false }),
  )
  // The floor is tiled cell by cell, so it reads as the board the marbles stand on.
  const floorTiles = keep(
    canvasTexture(64, 64, (context) => {
      context.fillStyle = palette.floor
      context.fillRect(0, 0, 64, 64)
      context.fillStyle = palette.tile
      context.globalAlpha = 0.55
      context.beginPath()
      context.roundRect(5, 5, 54, 54, 12)
      context.fill()
    }),
  )
  floorTiles.wrapS = RepeatWrapping
  floorTiles.wrapT = RepeatWrapping
  const floorMaterials = [0, 1].map(() =>
    keep(new MeshBasicMaterial({ map: floorTiles, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide })),
  )
  const floors = floorMaterials.map((material) => new Mesh(keep(new PlaneGeometry(1, 1)), material))
  // A little self-light keeps the grooves light and clear without outshining the marbles.
  const tube = { color: palette.tube, emissive: palette.tube, emissiveIntensity: 0.12, roughness: 0.35, metalness: 0.05 }
  const tubeMaterial = keep(new MeshStandardMaterial(tube))
  const ceilingTubeMaterial = keep(new MeshStandardMaterial({ ...tube, transparent: true, opacity: 0.4 }))
  // Marks lie in layers a hair apart and are seen from both sides of the glass, so their draw order layers them,
  // not depth: outline, disc, symbol, ring. They write no depth and the marbles always pass in front.
  const markMaterial = keep(new MeshBasicMaterial({ side: DoubleSide, depthWrite: false }))
  const outlineMaterial = keep(new MeshBasicMaterial({ color: palette.outline, side: DoubleSide, depthWrite: false }))
  const marbleOutlineMaterial = keep(new MeshBasicMaterial({ color: palette.outline, side: BackSide }))
  const marbleMaterials = Object.fromEntries(
    colors.map((color) => [
      color,
      keep(
        new MeshPhysicalMaterial({
          map: keep(marbleTexture(color)),
          roughness: 0.25,
          metalness: 0.1,
          // A little of its own colour as light keeps a marble bright on the shaded side too.
          emissive: palette[color],
          emissiveIntensity: 0.18,
          clearcoat: 1,
          clearcoatRoughness: 0.08,
        }),
      ),
    ]),
  ) as Record<Color, MeshPhysicalMaterial>
  const marbleGeometry = keep(new SphereGeometry(marbleRadius, 32, 16))
  const marbleOutlineGeometry = keep(new SphereGeometry(marbleRadius + outlineWidth, 24, 12))

  const straightGeometry = keep(new CylinderGeometry(tubeRadius, tubeRadius, 1, 12, 1, true))
  const jointGeometry = keep(new SphereGeometry(tubeRadius, 12, 8))
  const bendGeometry = keep(new TorusGeometry(0.5 + tubeLift, tubeRadius, 10, 12, Math.PI / 2))
  const discGeometry = keep(new CircleGeometry(0.27, 32))
  const ringGeometry = keep(new TorusGeometry(0.3, 0.06, 8, 32))
  const markOutlineGeometry = keep(new CircleGeometry(0.3 + 0.06 + outlineWidth, 32))
  const barGeometry = keep(new PlaneGeometry(0.42, 0.11))
  const dotGeometry = keep(new CircleGeometry(0.09, 16))
  const vortexGeometry = keep(new PlaneGeometry(0.5, 0.5))
  const vortexMap = keep(vortexTexture())
  const vortexMaterial = keep(new MeshBasicMaterial({ map: vortexMap, transparent: true, side: DoubleSide, depthWrite: false }))
  const glowGeometry = keep(new TorusGeometry(0.38, 0.08, 8, 32))
  const lightGeometry = keep(new TorusGeometry(0.34, 0.035, 8, 32))

  // Confetti flies in the world, not in the body: it must not turn with the win spin.
  const confettiMaterial = keep(new MeshBasicMaterial({ side: DoubleSide }))
  const confetti = new InstancedMesh(keep(new PlaneGeometry(0.16, 0.1)), confettiMaterial, confettiPieces)
  confetti.frustumCulled = false
  confetti.layers.set(marksLayer)
  confetti.renderOrder = 30
  confetti.visible = false
  keep(confetti)
  scene.add(confetti)

  /** Objects of the current level, rebuilt by `build`. */
  let level: {
    size: number
    glass: Mesh
    straight: { rest: InstancedMesh; ceiling: InstancedMesh; placements: { matrix: Matrix4; normals: Vec[] }[] }
    joints: { rest: InstancedMesh; ceiling: InstancedMesh; placements: { matrix: Matrix4; normal: Vec }[] }
    marbles: Map<Color, { mesh: Mesh; outline: number; at: Vector3 | undefined; rolling: Quaternion }>
    marbleOutlines: InstancedMesh
    ceiling: string
    discs: InstancedMesh
    holes: Map<Color, { disc: number; tint: string; light: Mesh<BufferGeometry, MeshBasicMaterial> }>
    traps: { cell: CellId; glow: Mesh<BufferGeometry, MeshBasicMaterial> }[]
  } | undefined
  const levelResources: { dispose(): void }[] = []

  /** `capacity` leaves room for meshes whose instances `setCeiling` fills later. */
  const instanced = (geometry: BufferGeometry, material: Material, matrices: readonly Matrix4[], layer = 0, capacity = matrices.length) => {
    const mesh = new InstancedMesh(geometry, material, Math.max(1, capacity))
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix))
    mesh.count = matrices.length
    mesh.frustumCulled = false
    mesh.layers.set(layer)
    levelResources.push(mesh)
    body.add(mesh)
    return mesh
  }

  const coloured = (mesh: InstancedMesh, tints: readonly string[]) => {
    tints.forEach((tint, index) => mesh.setColorAt(index, new ThreeColor(tint)))
    return mesh
  }

  let viewSize = { width: 1, height: 1 }
  let layout: BodyLayout = { orientation: 'landscape', centreX: 0.5, centreY: 0.5, radius: 0.5 }

  const placeCamera = () => {
    const { width, height } = viewSize
    // The circumscribed sphere covers `layout.radius` px: its angular radius α has tan α = r_px · tan(fov/2) / (h/2).
    const sphere = (Math.sqrt(3) * (level?.size ?? 3)) / 2
    const angle = Math.atan((layout.radius * Math.tan((fieldOfView * Math.PI) / 360)) / (height / 2))
    camera.position.copy(viewDirection).multiplyScalar(sphere / Math.sin(angle))
    camera.lookAt(0, 0, 0)
    camera.aspect = width / height
    // The body sits at the layout's centre: in the game, the middle of its area left of the landscape button column.
    camera.setViewOffset(width, height, width / 2 - layout.centreX, height / 2 - layout.centreY, width, height)
    camera.updateProjectionMatrix()
  }

  const sameVec = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

  const marbleScene = {
    canvas,

    resize({ width, height, pixelRatio }: Viewport, place?: (width: number, height: number) => BodyLayout): BodyLayout {
      // The drawing buffer is rounded like the template's smoke test expects; three would floor it.
      const ratio = Math.min(pixelRatio, 2)
      renderer.setPixelRatio(1)
      renderer.setSize(Math.round(width * ratio), Math.round(height * ratio), false)
      const orientation = width >= height ? 'landscape' : 'portrait'
      const areaWidth = orientation === 'landscape' ? width - hudStrip.landscape : width
      const areaHeight = orientation === 'portrait' ? height - 2 * hudStrip.portrait : height
      const shorter = Math.max(1, Math.min(areaWidth, areaHeight))
      const diameter = Math.max(1, Math.min(largestShare * shorter, shorter - 2 * (arrowSize + arrowGap + edgeMargin)))
      viewSize = { width: Math.max(1, width), height: Math.max(1, height) }
      layout = place?.(width, height) ?? { orientation, centreX: areaWidth / 2, centreY: height / 2, radius: diameter / 2 }
      placeCamera()
      return layout
    },

    build(next: Board) {
      for (const resource of levelResources.splice(0)) {
        if (resource instanceof InstancedMesh) resource.removeFromParent()
        resource.dispose()
      }
      if (level) {
        level.glass.removeFromParent()
        for (const { mesh } of level.marbles.values()) mesh.removeFromParent()
        for (const { light } of level.holes.values()) light.removeFromParent()
        for (const { glow } of level.traps) glow.removeFromParent()
      }

      const size = next.size
      const traps = [...next.traps]
      body.position.setScalar(-size / 2)
      const standTop = -size / 2 - pedestal.gap
      stand.scale.set(pedestal.radius * size, pedestal.height, pedestal.radius * size)
      stand.position.y = standTop - pedestal.height / 2
      shadow.scale.setScalar(size * 0.95)
      shadow.position.y = standTop + 0.01
      floorTiles.repeat.setScalar(size - 2 * glassRounding)
      floorTiles.offset.setScalar(glassRounding)
      const centre = new Vector3().setScalar(size / 2)

      const glassGeometry = new RoundedBoxGeometry(size, size, size, 3, glassRounding)
      levelResources.push(glassGeometry)
      const glass = new Mesh(glassGeometry, glassMaterial)
      glass.position.copy(centre)
      glass.renderOrder = 2
      body.add(glass)

      // The twelve edges of the glass, a thin brighter line along each rounding.
      const edgeGeometry = new CylinderGeometry(0.035, 0.035, size, 6, 1, true)
      levelResources.push(edgeGeometry)
      const inset = glassRounding * (1 - Math.SQRT1_2)
      const edgeMatrices: Matrix4[] = []
      for (let axis = 0; axis < 3; axis++) {
        const [first, second] = [0, 1, 2].filter((other) => other !== axis)
        for (const a of [inset, size - inset]) {
          for (const b of [inset, size - inset]) {
            const position = new Vector3()
            position.setComponent(axis, size / 2)
            position.setComponent(first, a)
            position.setComponent(second, b)
            const along = new Vector3().setComponent(axis, 1)
            const across = new Vector3().setComponent(first, 1)
            edgeMatrices.push(placement(position, across, along))
          }
        }
      }
      const edges = instanced(edgeGeometry, edgeMaterial, edgeMatrices)
      edges.renderOrder = 3

      const straightPlacements: { matrix: Matrix4; normals: Vec[] }[] = []
      const bendMatrices: Matrix4[] = []
      const jointPlacements = new Map<CellId, { matrix: Matrix4; normal: Vec }>()
      for (const groove of next.grooves) {
        const [a, b] = grooveCells(groove).map(readCell)
        for (const cell of [a, b]) {
          jointPlacements.set(cell.id, { matrix: new Matrix4().setPosition(pointOn(cell.id, tubeLift)), normal: cell.normal })
        }
        const n = vector(a.normal)
        if (sameVec(a.normal, b.normal)) {
          const from = pointOn(a.id, tubeLift)
          const along = pointOn(b.id, tubeLift).sub(from)
          straightPlacements.push({
            matrix: placement(from.clone().addScaledVector(along, 0.5), n, along.normalize()),
            normals: [a.normal, b.normal],
          })
        } else {
          // Over the edge: a quarter circle about the line half a cell below the first cell (motion.ts, `pathPoint`).
          const pivotPoint = vector(cellCentre(a.id)).addScaledVector(n, -0.5)
          bendMatrices.push(placement(pivotPoint, n, vector(b.normal)))
        }
      }
      const straightRest = instanced(straightGeometry, tubeMaterial, [], 0, straightPlacements.length)
      const straightCeiling = instanced(straightGeometry, ceilingTubeMaterial, [], 0, straightPlacements.length)
      const joints = [...jointPlacements.values()]
      const jointRest = instanced(jointGeometry, tubeMaterial, [], 0, joints.length)
      const jointCeiling = instanced(jointGeometry, ceilingTubeMaterial, [], 0, joints.length)
      instanced(bendGeometry, tubeMaterial, bendMatrices)

      // Holes and traps share the disc and the ring; the symbol meshes hold only the holes that use them.
      const holes = [...next.holes].map(([cell, color]) => ({ color, cell }))
      const darker = (color: Color) => `#${new ThreeColor(palette[color]).multiplyScalar(0.55).getHexString()}`
      const markCells = [...holes.map(({ cell }) => cell), ...traps]
      const flat = (cell: CellId, lift: number) => flatOn(readCell(cell).normal, pointOn(cell, lift))
      const markOutlines = instanced(markOutlineGeometry, outlineMaterial, markCells.map((cell) => flat(cell, 0.01)), marksLayer)
      const holeTint = (color: Color) => (marbleMarks[color].hole === 'full' ? palette[color] : darker(color))
      const discs = coloured(
        instanced(discGeometry, markMaterial, markCells.map((cell) => flat(cell, 0.02)), marksLayer),
        [...holes.map(({ color }) => holeTint(color)), ...traps.map(() => palette.trap)],
      )
      const vortex = instanced(vortexGeometry, vortexMaterial, traps.map((cell) => flat(cell, 0.025)), marksLayer)
      vortex.visible = traps.length > 0
      /** A mark of its own (not instanced), because it fades on its own: the light of a hole, the glow of a trap. */
      const fading = (geometry: BufferGeometry, color: string, cell: CellId, lift: number) => {
        const material = new MeshBasicMaterial({ color, transparent: true, opacity: 0, side: DoubleSide, depthWrite: false })
        levelResources.push(material)
        const mesh = new Mesh(geometry, material)
        flat(cell, lift).decompose(mesh.position, mesh.quaternion, mesh.scale)
        mesh.layers.set(marksLayer)
        mesh.visible = false
        body.add(mesh)
        return mesh
      }
      const rings = coloured(
        instanced(ringGeometry, markMaterial, markCells.map((cell) => flat(cell, 0.03)), marksLayer),
        [...holes.map(({ color }) => palette[color]), ...traps.map(() => palette.trapRim)],
      )
      const symbol = (kind: 'bar' | 'dot') => holes.filter(({ color }) => marbleMarks[color].hole === kind)
      const bars = coloured(
        instanced(barGeometry, markMaterial, symbol('bar').map(({ cell }) => flat(cell, 0.03)), marksLayer),
        symbol('bar').map(({ color }) => palette[color]),
      )
      const dots = coloured(
        instanced(dotGeometry, markMaterial, symbol('dot').map(({ cell }) => flat(cell, 0.03)), marksLayer),
        symbol('dot').map(({ color }) => palette[color]),
      )
      const holeMarks = new Map(
        holes.map(({ color, cell }, disc) => [color, { disc, tint: holeTint(color), light: fading(lightGeometry, '#ffffff', cell, 0.04) }] as const),
      )
      const trapMarks = traps.map((cell) => ({ cell, glow: fading(glowGeometry, palette.trapRim, cell, 0.04) }))
      const marks = [
        markOutlines,
        discs,
        vortex,
        rings,
        bars,
        dots,
        ...trapMarks.map(({ glow }) => glow),
        ...[...holeMarks.values()].map(({ light }) => light),
      ]
      marks.forEach((mesh, index) => (mesh.renderOrder = 10 + index))

      const marbleColors = next.colors
      const marbleOutlines = instanced(marbleOutlineGeometry, marbleOutlineMaterial, marbleColors.map(() => new Matrix4()), marksLayer)
      marbleOutlines.renderOrder = 20
      const marbles = new Map(
        marbleColors.map((color, outline) => {
          const mesh = new Mesh(marbleGeometry, marbleMaterials[color])
          mesh.layers.set(marksLayer)
          mesh.renderOrder = 21
          body.add(mesh)
          return [color, { mesh, outline, at: undefined, rolling: new Quaternion() }] as const
        }),
      )
      for (let piece = 0; piece < confettiPieces; piece++) {
        confetti.setColorAt(piece, new ThreeColor(palette[marbleColors[piece % marbleColors.length]]))
      }
      if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true

      for (const floor of floors) {
        floor.renderOrder = 1
        body.add(floor)
      }

      level = {
        size,
        glass,
        straight: { rest: straightRest, ceiling: straightCeiling, placements: straightPlacements },
        joints: { rest: jointRest, ceiling: jointCeiling, placements: joints },
        marbles,
        marbleOutlines,
        ceiling: '',
        discs,
        holes: holeMarks,
        traps: trapMarks,
      }
      placeCamera()
      for (const color of marbleColors) {
        marbleScene.placeMarble(color, pointOn(next.start.marbles[color]!, marbleLift), { jump: true })
      }
    },

    setRotation(rotation: Quaternion) {
      pivot.quaternion.copy(rotation)
    },

    setFloor(from: Vec, to: Vec, mix: number) {
      if (!level) return
      const size = level.size
      const faces: [Vec, number][] = [
        [from, 1 - mix],
        [to, mix],
      ]
      faces.forEach(([normal, share], index) => {
        const centre = new Vector3().setScalar(size / 2).addScaledVector(vector(normal), size / 2 + 0.005)
        const floor = floors[index]
        flatOn(normal, centre).decompose(floor.position, floor.quaternion, floor.scale)
        floor.scale.set(size - 2 * glassRounding, size - 2 * glassRounding, 1)
        floorMaterials[index].opacity = floorOpacity * share
      })
    },

    setCeiling(gravity: Vec) {
      if (!level) return
      const key = gravity.join()
      if (level.ceiling === key) return
      level.ceiling = key
      const onCeiling = (normal: Vec) => sameVec(normal, [-gravity[0], -gravity[1], -gravity[2]] as Vec)
      const split = <T>(items: readonly T[], up: (item: T) => boolean, rest: InstancedMesh, ceiling: InstancedMesh, matrix: (item: T) => Matrix4) => {
        rest.count = 0
        ceiling.count = 0
        for (const item of items) {
          const mesh = up(item) ? ceiling : rest
          mesh.setMatrixAt(mesh.count++, matrix(item))
        }
        rest.instanceMatrix.needsUpdate = true
        ceiling.instanceMatrix.needsUpdate = true
      }
      split(level.straight.placements, ({ normals }) => normals.every(onCeiling), level.straight.rest, level.straight.ceiling, ({ matrix }) => matrix)
      split(level.joints.placements, ({ normal }) => onCeiling(normal), level.joints.rest, level.joints.ceiling, ({ matrix }) => matrix)
    },

    placeMarble(color: Color, position: Vector3 | undefined, { jump = false, scale = 1, spin = 0 }: MarbleLook = {}) {
      const marble = level?.marbles.get(color)
      if (!level || !marble) return
      const { mesh, rolling } = marble
      // The outward normal at the marble is close enough to the direction from the cube's centre.
      const normalAt = (point: Vector3) => point.clone().subScalar(level!.size / 2)
      if (jump) rolling.identity()
      else if (position && marble.at) {
        // Rolling without slipping: turn about the axis across the travel by distance / radius.
        const travel = position.clone().sub(marble.at)
        const axis = new Vector3().crossVectors(normalAt(marble.at), travel)
        if (axis.lengthSq() > 1e-12) {
          rolling.premultiply(new Quaternion().setFromAxisAngle(axis.normalize(), travel.length() / marbleRadius))
        }
      }
      marble.at = position?.clone()
      const shown = position !== undefined && scale > 0
      mesh.visible = shown
      if (position) {
        mesh.position.copy(position)
        mesh.scale.setScalar(scale)
        mesh.quaternion.copy(rolling)
        if (spin !== 0) mesh.quaternion.premultiply(new Quaternion().setFromAxisAngle(normalAt(position).normalize(), spin))
      }
      level.marbleOutlines.setMatrixAt(
        marble.outline,
        shown ? new Matrix4().makeScale(scale, scale, scale).setPosition(position) : new Matrix4().makeScale(0, 0, 0),
      )
      level.marbleOutlines.instanceMatrix.needsUpdate = true
    },

    setHoleFilled(color: Color, filled: boolean) {
      const hole = level?.holes.get(color)
      if (!level || !hole) return
      level.discs.setColorAt(hole.disc, new ThreeColor(filled ? palette[color] : hole.tint))
      level.discs.instanceColor!.needsUpdate = true
    },

    setHoleLight(color: Color, progress: number) {
      const light = level?.holes.get(color)?.light
      if (!light) return
      light.visible = progress >= 0 && progress < 1
      light.scale.setScalar(1 + 1.2 * progress)
      light.material.opacity = 0.9 * (1 - progress)
    },

    setTrapGlow(strength: number, only?: CellId) {
      for (const { cell, glow } of level?.traps ?? []) {
        const shown = strength > 0 && (only === undefined || only === cell)
        glow.visible = shown
        glow.material.opacity = shown ? strength : 0
        glow.scale.setScalar(1 + 0.15 * strength)
      }
    },

    setVortex(angle: number) {
      vortexMap.rotation = angle
    },

    setBodyScale(scale: number) {
      pivot.scale.setScalar(scale)
    },

    setOpacity(opacity: number) {
      canvas.style.opacity = opacity < 1 ? String(opacity) : ''
    },

    setDim(amount: number) {
      // The filter darkens the body, the tint the transparent rest of the canvas, so the whole scene darkens alike.
      canvas.style.filter = amount > 0 ? `brightness(${1 - 0.2 * amount})` : ''
      canvas.style.backgroundColor = amount > 0 ? `rgb(0 0 0 / ${0.2 * amount})` : ''
    },

    setConfetti(progress: number) {
      confetti.visible = progress >= 0 && progress < 1
      if (!confetti.visible || !level) return
      // A burst from the top of the body: every piece leaves at its own angle (golden angle) and speed, then falls.
      const time = progress * confettiFlightS
      const top = level.size * 0.6
      const piece = new Matrix4()
      const turn = new Quaternion()
      const size = 1 - Math.max(0, progress - 0.7) / 0.3
      for (let index = 0; index < confettiPieces; index++) {
        const angle = index * 2.39996
        const speed = level.size * (0.9 + 0.35 * (index % 4))
        const rise = level.size * (2.2 + 0.4 * (index % 3))
        const position = new Vector3(
          Math.cos(angle) * speed * time,
          top + rise * time - level.size * 3.2 * time * time,
          Math.sin(angle) * speed * time,
        )
        turn.setFromAxisAngle(new Vector3(Math.cos(angle), 1, Math.sin(angle)).normalize(), angle + time * 12)
        piece.compose(position, turn, new Vector3(size, size, size))
        confetti.setMatrixAt(index, piece)
      }
      confetti.instanceMatrix.needsUpdate = true
    },

    render() {
      renderer.info.autoReset = false
      renderer.info.reset()
      renderer.clear()
      camera.layers.set(0)
      renderer.render(scene, camera)
      // The marks layer gets a fresh depth buffer: glass and grooves never cover a marble, hole or trap (§9.3).
      renderer.clearDepth()
      camera.layers.set(marksLayer)
      renderer.render(scene, camera)
    },

    drawCalls() {
      return renderer.info.render.calls
    },

    dispose() {
      for (const resource of [...levelResources.splice(0), ...shared.splice(0)]) resource.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
  return marbleScene
}
