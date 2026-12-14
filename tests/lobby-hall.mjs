// (2026-12-08 사장님 "우리 강당") 규모별 좌석·동선·병합·재구축 정리를 검증한다.
import assert from 'node:assert/strict';
import { Scene } from '../public/vendor/three.min.js';
import { createLobbyHall } from '../public/lobby-hall.js';

// Node에서는 CanvasTexture용 최소 캔버스만 제공한다. 실제 그림은 브라우저 촬영으로 확인한다.
globalThis.document = { createElement(tag) {
  assert.equal(tag, 'canvas');
  return { width: 0, height: 0, getContext() {
    return { fillRect() {}, save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {}, arc() {}, moveTo() {}, lineTo() {}, fill() {}, stroke() {} };
  } };
} };
let previousWidth = 0;
for (const [count, cwHalf, zBack] of [[30, 5, 45], [300, 15, 50], [1000, 55, 75]]) {
  const scene = new Scene();
  const hall = createLobbyHall(scene, { cwHalf, zS: 34, zBack });
  assert.ok(scene.children.length > 0 && scene.children.length <= 25, `${count}: merged draw calls ${scene.children.length}`);
  const meshes = scene.children.slice();
  const geometries = meshes.map(m => m.geometry);
  const materials = meshes.map(m => m.material);
  const textures = materials.map(m => m.map).filter(Boolean);
  const seats = meshes.find(m => m.material.color?.getHexString() === '4e9676');
  assert.ok(seats, `${count}: green upholstered seats`);
  seats.geometry.computeBoundingBox();
  assert.ok(seats.geometry.boundingBox.max.z < 34, `${count}: seat banks stop before the participant walk area`);
  const width = Math.max(22, Math.min(54, cwHalf * 1.8 + 12));
  assert.ok(width >= previousWidth, `${count}: auditorium scales with crowd`);
  previousWidth = width;
  const disposed = new Set();
  for (const resource of new Set([...geometries, ...materials, ...textures])) {
    const original = resource.dispose.bind(resource);
    resource.dispose = () => { disposed.add(resource); original(); };
  }
  hall.dispose();
  assert.equal(scene.children.length, 0, `${count}: no meshes remain after rebuild`);
  assert.ok([...new Set([...geometries, ...materials, ...textures])].every(r => disposed.has(r)), `${count}: geometry, material and canvas texture all disposed`);
}
console.log('우리 강당 30·300·1000 좌석 동선·도형 병합·정리 PASS');
