import { DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { GameDefinition } from '../game/contract.ts'
import levelsFile from './levels/levels.json' with { type: 'json' }

export const marbleGame: GameDefinition<null> = {
  levelCount: levelsFile.length,
  betterScore: 'lower',
  storage: { initial: () => null, parse: () => null },
  create(host) {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true })
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    host.append(renderer.domElement)
    const scene = new Scene()
    scene.add(new HemisphereLight('#ffffff', '#b8c4d6', 1.2))
    const sun = new DirectionalLight('#ffffff', 1.6)
    sun.position.set(3, 5, 4)
    scene.add(sun)
    scene.add(new Mesh(new RoundedBoxGeometry(3, 3, 3, 2, 0.12), new MeshStandardMaterial({ color: '#8fa3bf' })))
    const camera = new PerspectiveCamera(30, 1, 0.1, 100)
    camera.position.set(6, 6, 12)
    camera.lookAt(0, 0, 0)
    const draw = () => renderer.render(scene, camera)
    return {
      async startLevel() {
        draw()
      },
      restart() {},
      pause() {},
      resume() {},
      resize({ width, height, pixelRatio }) {
        renderer.setSize(Math.round(width * pixelRatio), Math.round(height * pixelRatio), false)
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        draw()
      },
      destroy() {
        renderer.dispose()
        renderer.domElement.remove()
      },
    }
  },
}
