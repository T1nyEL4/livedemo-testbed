import {Raycaster, Vector2, Vector3} from 'three';

export function installPartPicker({viewer, renderer, camera, partName}) {
  const canvas = renderer.domElement;
  const popup = document.createElement('div');
  popup.className = 'selected-part';
  popup.hidden = true;
  popup.setAttribute('role', 'status');
  const label = document.createElement('span');
  popup.append(label);
  viewer.append(popup);

  const ray = new Raycaster();
  const pointer = new Vector2();
  const projected = new Vector3();
  let press;
  let selection;

  function clear() {
    selection = undefined;
    popup.hidden = true;
    label.textContent = '';
  }

  function update() {
    if (!selection) return;
    const {mesh, point} = selection;
    mesh.localToWorld(projected.copy(point)).project(camera);
    popup.hidden = Math.max(Math.abs(projected.x), Math.abs(projected.y), Math.abs(projected.z)) > 1;
    if (popup.hidden) return;

    const bounds = canvas.getBoundingClientRect();
    const frame = viewer.getBoundingClientRect();
    const x = bounds.left - frame.left + (projected.x + 1) * bounds.width / 2;
    const y = bounds.top - frame.top + (1 - projected.y) * bounds.height / 2;
    const halfWidth = label.offsetWidth / 2;
    const labelX = Math.max(halfWidth + 8, Math.min(frame.width - halfWidth - 8, x));
    popup.style.left = x + 'px';
    popup.style.top = y + 'px';
    popup.style.setProperty('--label-offset', labelX - x + 'px');
    popup.classList.toggle('selected-part--below', y < label.offsetHeight + 24);
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary) {
      press = undefined;
      return;
    }
    if (event.button === 0 && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      press = {id: event.pointerId, x: event.clientX, y: event.clientY};
    }
  });

  function withinClickDistance(event) {
    return Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 5;
  }

  canvas.addEventListener('pointermove', event => {
    if (press?.id === event.pointerId && !withinClickDistance(event)) press = undefined;
  });
  canvas.addEventListener('pointercancel', () => { press = undefined; });
  canvas.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId) return;
    const isClick = withinClickDistance(event);
    press = undefined;
    if (!isClick || !model) return;

    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      (event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2,
    );
    if (Math.max(Math.abs(pointer.x), Math.abs(pointer.y)) > 1) return;

    ray.setFromCamera(pointer, camera);
    let glass;
    let hit;
    for (const intersection of ray.intersectObject(model, true)) {
      const mesh = intersection.object;
      const material = Array.isArray(mesh.material)
        ? mesh.material[intersection.face?.materialIndex]
        : mesh.material;
      if (!material?.visible || material.opacity <= 0) continue;
      if (renderer.localClippingEnabled &&
          material.clippingPlanes?.some(plane => plane.distanceToPoint(intersection.point) < 0)) continue;

      let part = mesh;
      while (part && part.visible && !part.userData.c3d_part) part = part.parent;
      if (!part?.userData.c3d_part || !part.visible) continue;

      const candidate = {id: part.userData.c3d_part, mesh, point: intersection.point};
      // The clear watch crystal should let clicks reach the mechanism underneath.
      if (material.transparent && material.opacity < 0.1) {
        glass ??= candidate;
        continue;
      }
      hit = candidate;
      break;
    }

    hit ??= glass;
    if (!hit) {
      clear();
      return;
    }
    selection = {...hit, point: hit.mesh.worldToLocal(hit.point)};
    label.textContent = partName(hit.id);
    update();
  });

  let model;
  return {
    setModel(root) { model = root; clear(); },
    update,
  };
}
