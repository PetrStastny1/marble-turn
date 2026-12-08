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
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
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

const palette = {
  glass: '#ffffff',
  tube: '#8fa3bf',
  red: '#ff4d5e',
  blue: '#2e7cf6',
  yellow: '#ffc21a',
  trap: '#1b1f2a',
  trapRim: '#6b4eff',
  floor: '#2e7cf6',
  outline: '#ffffff',
  shadow: '#1d2433',
} as const

/** The lighter drawing on a marble and the symbol in its hole (BRIEF §9.1, colour blindness). */
const marbleMarks: Readonly<Record<Color, { light: string; hole: 'full' | 'bar' | 'dot' }>> = {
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
export const arrowGap = 16
const edgeMargin = 8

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

export interface MarbleScene {
  readonly canvas: HTMLCanvasElement
  /** Places the body for `viewport` and returns where it is on the screen. */
  resize(viewport: Viewport): BodyLayout
  /** Builds the grooves, holes, traps and marbles of a level and removes those of the previous level. */
  build(board: Board): void
  setRotation(rotation: Quaternion): void
  /** Tints the floor: the face with normal `to` at `mix` (0–1), the face with normal `from` at `1 − mix`. */
  setFloor(from: Vec, to: Vec, mix: number): void
  /** Grooves on the ceiling (the face with normal `−gravity`) fade, they cross the view of the floor (§9.3). */
  setCeiling(gravity: Vec): void
  /**
   * Moves a marble to `position` (body coordinates) and turns it by the distance it rolled; `undefined` hides it.
   * `jump` places it without rolling, e.g. at the start of a level.
   */
  placeMarble(color: Color, position: Vector3 | undefined, jump?: boolean): void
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

  const shadow = new Mesh(
    keep(new PlaneGeometry(1, 1)),
    keep(
      new MeshBasicMaterial({
        color: palette.shadow,
        transparent: true,
        opacity: 0.18,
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
    new MeshBasicMaterial({ color: palette.glass, transparent: true, opacity: 0.55, depthWrite: false }),
  )
  const floorMaterials = [0, 1].map(() =>
    keep(new MeshBasicMaterial({ color: palette.floor, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide })),
  )
  const floors = floorMaterials.map((material) => new Mesh(keep(new PlaneGeometry(1, 1)), material))
  const tubeMaterial = keep(new MeshStandardMaterial({ color: palette.tube, roughness: 0.4, metalness: 0.05 }))
  const ceilingTubeMaterial = keep(
    new MeshStandardMaterial({ color: palette.tube, roughness: 0.4, metalness: 0.05, transparent: true, opacity: 0.4 }),
  )
  // Marks lie in layers a hair apart and are seen from both sides of the glass, so their draw order layers them,
  // not depth: outline, disc, symbol, ring. They write no depth and the marbles always pass in front.
  const markMaterial = keep(new MeshBasicMaterial({ side: DoubleSide, depthWrite: false }))
  const outlineMaterial = keep(new MeshBasicMaterial({ color: palette.outline, side: DoubleSide, depthWrite: false }))
  const marbleOutlineMaterial = keep(new MeshBasicMaterial({ color: palette.outline, side: BackSide }))
  const marbleMaterials = Object.fromEntries(
    colors.map((color) => [
      color,
      keep(new MeshStandardMaterial({ map: keep(marbleTexture(color)), roughness: 0.25, metalness: 0.1 })),
    ]),
  ) as Record<Color, MeshStandardMaterial>
  const marbleGeometry = keep(new SphereGeometry(marbleRadius, 32, 16))
  const marbleOutlineGeometry = keep(new SphereGeometry(marbleRadius + outlineWidth, 24, 12))

  const straightGeometry = keep(new CylinderGeometry(tubeRadius, tubeRadius, 1, 12, 1, true))
  const jointGeometry = keep(new SphereGeometry(tubeRadius, 12, 8))
  const bendGeometry = keep(new TorusGeometry(0.5 + tubeLift, tubeRadius, 10, 12, Math.PI / 2))
  const discGeometry = keep(new CircleGeometry(0.27, 32))
  const ringGeometry = keep(new TorusGeometry(0.3, 0.045, 8, 32))
  const markOutlineGeometry = keep(new CircleGeometry(0.3 + 0.045 + outlineWidth, 32))
  const barGeometry = keep(new PlaneGeometry(0.42, 0.11))
  const dotGeometry = keep(new CircleGeometry(0.09, 16))

  /** Objects of the current level, rebuilt by `build`. */
  let level: {
    size: number
    glass: Mesh
    straight: { rest: InstancedMesh; ceiling: InstancedMesh; placements: { matrix: Matrix4; normals: Vec[] }[] }
    joints: { rest: InstancedMesh; ceiling: InstancedMesh; placements: { matrix: Matrix4; normal: Vec }[] }
    marbles: Map<Color, { mesh: Mesh; outline: number; at: Vector3 | undefined }>
    marbleOutlines: InstancedMesh
    ceiling: string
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
    // The body sits in the middle of its area, left of the landscape button column.
    camera.setViewOffset(width, height, width / 2 - layout.centreX, 0, width, height)
    camera.updateProjectionMatrix()
  }

  const sameVec = (a: Vec, b: Vec) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

  const marbleScene = {
    canvas,

    resize({ width, height, pixelRatio }: Viewport): BodyLayout {
      // The drawing buffer is rounded like the template's smoke test expects; three would floor it.
      const ratio = Math.min(pixelRatio, 2)
      renderer.setPixelRatio(1)
      renderer.setSize(Math.round(width * ratio), Math.round(height * ratio), false)
      const orientation = width >= height ? 'landscape' : 'portrait'
      const areaWidth = orientation === 'landscape' ? width - hudStrip.landscape : width
      const areaHeight = orientation === 'portrait' ? height - 2 * hudStrip.portrait : height
      const shorter = Math.max(1, Math.min(areaWidth, areaHeight))
      const diameter = Math.max(1, Math.min(0.7 * shorter, shorter - 2 * (arrowSize + arrowGap + edgeMargin)))
      viewSize = { width: Math.max(1, width), height: Math.max(1, height) }
      layout = { orientation, centreX: areaWidth / 2, centreY: height / 2, radius: diameter / 2 }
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
      }

      const size = next.size
      const traps = [...next.traps]
      body.position.setScalar(-size / 2)
      shadow.scale.setScalar(size * 2.2)
      shadow.position.y = -size * 0.75
      const centre = new Vector3().setScalar(size / 2)

      const glassGeometry = new RoundedBoxGeometry(size, size, size, 3, glassRounding)
      levelResources.push(glassGeometry)
      const glass = new Mesh(glassGeometry, glassMaterial)
      glass.position.copy(centre)
      glass.renderOrder = 2
      body.add(glass)

      // The twelve edges of the glass, a thin brighter line along each rounding.
      const edgeGeometry = new CylinderGeometry(0.025, 0.025, size, 6, 1, true)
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
      const discs = coloured(
        instanced(discGeometry, markMaterial, markCells.map((cell) => flat(cell, 0.02)), marksLayer),
        [...holes.map(({ color }) => (marbleMarks[color].hole === 'full' ? palette[color] : darker(color))), ...traps.map(() => palette.trap)],
      )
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
      const marks = [markOutlines, discs, rings, bars, dots]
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
          return [color, { mesh, outline, at: undefined }] as const
        }),
      )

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
      }
      placeCamera()
      for (const color of marbleColors) marbleScene.placeMarble(color, pointOn(next.start.marbles[color]!, marbleLift), true)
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
        floorMaterials[index].opacity = 0.1 * share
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

    placeMarble(color: Color, position: Vector3 | undefined, jump = false) {
      const marble = level?.marbles.get(color)
      if (!level || !marble) return
      const { mesh } = marble
      if (jump) mesh.quaternion.identity()
      else if (position && marble.at) {
        // Rolling without slipping: turn about the axis across the travel by distance / radius. The outward normal
        // at the marble is close enough to the direction from the cube's centre.
        const travel = position.clone().sub(marble.at)
        const normal = marble.at.clone().subScalar(level.size / 2)
        const axis = new Vector3().crossVectors(normal, travel)
        if (axis.lengthSq() > 1e-12) {
          mesh.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis.normalize(), travel.length() / marbleRadius))
        }
      }
      marble.at = position?.clone()
      mesh.visible = position !== undefined
      if (position) mesh.position.copy(position)
      level.marbleOutlines.setMatrixAt(
        marble.outline,
        position ? new Matrix4().setPosition(position) : new Matrix4().makeScale(0, 0, 0),
      )
      level.marbleOutlines.instanceMatrix.needsUpdate = true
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
