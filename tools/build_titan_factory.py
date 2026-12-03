"""Bake configured characters against the game's shared glTF skin, clips and textures."""
import argparse
import gzip
from io import BytesIO
import json
from pathlib import Path
import re
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
from glb_data import GLB

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / 'assets/models'
PREVIOUS = {'gender_male': 1, 'muscle_max': .65, 'face_mouth_width_incr': 1,
            'face_jaw_width_incr': .75, 'face_eye_size_incr': .45, 'face_lips_decr': .7}
HAIR = ('short02', 'short04', 'bob02', 'ponytail01')
EXPRESSIONS = ('curiosity', 'detected', 'aggressive', 'surprise', 'impact')


def smooth(x):
    t = np.clip(x, 0, 1)
    return t * t * (3 - 2 * t)


def weights(shape):
    result = {'gender_male': 1, 'age_old': shape['age'], 'muscle_max': shape['muscle'],
              'face_mouth_width_incr': .3 + max(0, shape['jaw']) * .48}
    fields = {'nose_width': 'nose', 'nose_length': 'nose', 'jaw_width': 'jaw',
              'chin': 'jaw', 'cheekbones': 'cheeks', 'eye_size': 'eyes',
              'ear_size': 'ear', 'lips': 'lips'}
    for target, key in fields.items():
        amount = shape[key]
        factor = .72 if target in ('nose_length', 'chin') else 1
        result[f'face_{target}_{"incr" if amount >= 0 else "decr"}'] = abs(amount) * factor
    mass = shape['mass']
    result['weight_max' if mass >= 0 else 'weight_min'] = abs(mass)
    return result


def weight(name, params):
    if name.startswith('corr_'):
        return min(params.get(key, 0) for key in name[5:].split('__'))
    return params.get(name, 0)


def shape_points(positions, traits):
    """Continuous field shared by garment, scalp, skin and skeleton landmarks."""
    x, y, z = positions.T
    arm = smooth((abs(x) - .155) / .16) * smooth((y - .86) / .14)
    shoulder = smooth((y - 1.03) / .27) * (1 - smooth((y - 1.39) / .13))
    head = smooth((y - 1.42) / .135) * (1 - arm)
    legs = np.minimum(np.maximum(0, y), .92) * (traits['legs'] - 1)
    legs = legs * (1 - arm) + arm * .92 * (traits['legs'] - 1)
    dx = x * (traits['width'] - 1) * (1 - head) + x * (traits['skull'] - 1) * head
    dx += np.sign(x) * arm * (abs(x) - .16) * (traits['arms'] - 1)
    dx += head * (y - 1.55) * traits['asymmetry'] * .2
    dy = legs + traits['shoulders'] * shoulder * smooth(abs(x) / .19)
    dy += arm * (y - 1.38) * (traits['arms'] - 1)
    dy += head * (y - 1.59) * (traits['skull'] - 1) * .68
    dz = z * (traits['depth'] - 1) * (1 - head) + head * (z - .035) * (traits['skull'] - 1) * .65
    dz += traits['stoop'] * smooth((y - .98) / .65)
    return positions + np.stack((dx, dy, dz), axis=-1)


def primitives(model):
    return {model.g['materials'][p['material']]['name']: (mesh, p)
            for mesh in model.g['meshes'] for p in mesh['primitives']}


def attr(model, primitive, name):
    return model.array(primitive['attributes'][name])


def morphs(model, mesh, primitive):
    return {name: model.array(target['POSITION'])
            for name, target in zip(mesh['extras']['targetNames'], primitive['targets'])
            if 'POSITION' in target}


def blend(rest, targets, params):
    return rest + sum((delta * weight(key, params) for key, delta in targets.items()
                      if weight(key, params)), start=np.zeros_like(rest))


class Pack:
    def __init__(self):
        self.data = bytearray()

    def add(self, values, dtype):
        self.data.extend(bytes(-len(self.data) % 4))
        values = np.asarray(values, dtype=dtype).reshape(-1)
        ref = [len(self.data), len(values)]
        self.data.extend(values.tobytes())
        return ref

    def write(self, path):
        path.write_bytes(gzip.compress(self.data, compresslevel=9, mtime=0))


def texture(model, primitive, output, size=384):
    material = model.g['materials'][primitive['material']]
    index = material['pbrMetallicRoughness']['baseColorTexture']['index']
    source = model.g['textures'][index]['source']
    view = model.g['bufferViews'][model.g['images'][source]['bufferView']]
    start = view.get('byteOffset', 0)
    image = Image.open(BytesIO(model.bin[start:start + view['byteLength']])).convert('RGBA')
    image.thumbnail((size, size), Image.Resampling.LANCZOS)
    image.save(output, 'WEBP', quality=87, method=6)
    return material.get('alphaMode', 'OPAQUE')


def expressions(positions, blink):
    x, y, z = positions.T
    abs_x = abs(x)
    front = smooth((z - .06) / .069)
    brow = np.exp(-((y - 1.617) / .024)**2 - ((abs_x - .033) / .037)**2) * front
    cheek = np.exp(-((y - 1.576) / .035)**2 - ((abs_x - .055) / .026)**2) * front
    lower = np.exp(-((y - 1.531) / .029)**2 - (x / .064)**2) * front
    lip = np.exp(-((y - 1.55) / .018)**2 - ((abs_x - .032) / .028)**2) * front
    for rise, squeeze, smile, drop in [(8,.12,3,1), (12,0,0,2), (-10,.55,6,9), (15,0,-1,13), (-7,.9,-6,5)]:
        side = 1 + .26 * np.sign(x) if squeeze > .5 or smile == 3 else 1
        delta = np.stack((np.sign(x) * lip * smile * .00058,
                          brow * rise * .001 * side + cheek * squeeze * .006 - lower * drop * .001,
                          cheek * squeeze * .006 - lower * drop * .00043), axis=-1)
        yield delta + blink * squeeze


def rig_offsets(template, joints, params, traits):
    local = {}
    world = {}
    for i, node in enumerate(template.g['nodes']):
        matrix = np.eye(4)
        matrix[:3, :3] = Rotation.from_quat(node.get('rotation', [0, 0, 0, 1])).as_matrix() @ np.diag(node.get('scale', [1, 1, 1]))
        matrix[:3, 3] = node.get('translation', [0, 0, 0])
        local[i] = matrix
    parents = {child: i for i, node in enumerate(template.g['nodes']) for child in node.get('children', [])}
    def transform(i):
        if i not in world:
            world[i] = transform(parents[i]) @ local[i] if i in parents else local[i]
        return world[i]
    offsets = {}
    for index in template.g['skins'][0]['joints']:
        name = template.g['nodes'][index]['name']
        rest = transform(index)[:3, 3]
        delta = sum((np.array(move[name]) * (weight(key, params) - weight(key, PREVIOUS))
                     for key, move in joints['morphs'].items() if name in move), start=np.zeros(3))
        offsets[index] = shape_points(np.array([rest + delta * .75]), traits)[0] - rest
    result = {}
    for i, delta in offsets.items():
        parent = parents[i]
        adjustment = np.linalg.solve(transform(parent)[:3, :3], delta - offsets.get(parent, 0))
        result[template.g['nodes'][i]['name']] = adjustment.round(6).tolist()
    return result


def collision(body, spec):
    bottom, top = np.min(body[:, 1]), np.max(body[:, 1])
    extent = top - bottom
    def proportion(p):
        return round(float(p / extent), 4)
    pelvis_y = .92 * spec['legs']
    skull_y = shape_points(np.array([[0, 1.58, .08]]), spec)[0, 1]
    neck = shape_points(np.array([[0, 1.416, -.104]]), spec)[0]
    return {'radius': proportion(.15 * spec['width']),
            'reach': proportion(.40 * spec['arms'] + .04 * (spec['width'] - 1)),
            'nape': [proportion(neck[1] - bottom), proportion(neck[2])],
            'body': [[proportion((pelvis_y + skull_y) / 2 - bottom), proportion(.29 * spec['width']),
                      proportion(.37), proportion(.198 * spec['depth'])],
                     [proportion(skull_y - bottom), proportion(.135 * spec['skull']),
                      proportion(.16), proportion(.138 * spec['skull'])],
                     [proportion(pelvis_y * .48 - bottom), proportion(.19 * spec['width']),
                      proportion(pelvis_y * .50), proportion(.15 * spec['depth'])]]}


def export(roster, output):
    output.mkdir(parents=True, exist_ok=True)
    pack = Pack()
    sources = {key: GLB(MODELS / f'{key}.glb')
               for key in ['titan', 'base_body_anim', 'clothing_shorts', *('hair_' + h for h in HAIR)]}
    template = sources['titan']
    joints = json.loads((MODELS / 'base_body.joints.json').read_text())
    source_parts = {name: primitives(model) for name, model in sources.items()}
    rests, shared, hair_geometry, simplifications = {}, {}, {}, []
    for key, (_, primitive) in source_parts['titan'].items():
        src_key = 'clothing_shorts' if key == 'Cloth_shorts' else 'hair_short02' if key == 'Hair_short02' else 'base_body_anim'
        model = sources[src_key]
        mesh, original = source_parts[src_key][key]
        rest = attr(template, primitive, 'POSITION')
        pos = attr(model, original, 'POSITION')
        targets = morphs(model, mesh, original)
        prev = blend(pos, targets, PREVIOUS)
        dist, correspondence = cKDTree(prev).query(rest, k=1)
        if np.median(dist) > .003:
            raise ValueError(f'Correspondance du maillage incohérente pour {key}')
        rests[key] = (rest, pos, targets, prev, correspondence)
        shared[key] = {'count': len(rest)}
        if key in ['Skin', 'Cloth_shorts', 'Teeth', 'Hair_short02']:
            simplifications.append((shared[key], rest, template.array(primitive['indices']),
                                    (.48, .17, .058) if key == 'Skin' else (.52, .23, .11)))
        if key in ('Skin', 'Eyebrow', 'Eyelash'):
            blink = targets.get('blink_left', np.zeros_like(pos)) + targets.get('blink_right', np.zeros_like(pos))
            influential = np.flatnonzero(np.max(np.abs(pos - [.0, 1.59, .13]), axis=1)[correspondence] < .16)
            shared[key]['faceVertices'] = pack.add(influential, '<u2')
            shared[key]['expressions'] = [pack.add(np.round(d[correspondence][influential] * 100000), '<i2')
                                           for d in expressions(prev, blink)]
    for style in HAIR[1:]:
        src_key = 'hair_' + style
        model = sources[src_key]
        key, (mesh, primitive) = next(iter(source_parts[src_key].items()))
        pos = attr(model, primitive, 'POSITION')
        targets = morphs(model, mesh, primitive)
        baseline = blend(pos, targets, PREVIOUS)
        indices = model.array(primitive['indices'])
        bone_names = [template.g['nodes'][i]['name'] for i in template.g['skins'][0]['joints']]
        mapping = [bone_names.index(model.g['nodes'][i]['name']) for i in model.g['skins'][0]['joints']]
        alpha = texture(model, primitive, output / f'{style}.webp')
        hair_geometry[style] = {
            'name': key, 'count': len(pos), 'alpha': alpha, 'texture': f'{style}.webp',
            'positions': pack.add(baseline, '<f4'), 'uv': pack.add(attr(model, primitive, 'TEXCOORD_0'), '<f4'),
            'joints': pack.add(np.take(mapping, attr(model, primitive, 'JOINTS_0')), 'u1'),
            'weights': pack.add(np.rint(attr(model, primitive, 'WEIGHTS_0') * 255), 'u1'),
            'index': pack.add(indices, '<u2')}
        simplifications.append((hair_geometry[style], baseline, indices, (.55, .28, .12)))
        rests[key] = (baseline, pos, targets, baseline, np.arange(len(pos)))

    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'parts.json'
        path.write_text(json.dumps([{'positions': p.reshape(-1).tolist(), 'indices': i.reshape(-1).tolist(),
                                      'ratios': ratios} for _, p, i, ratios in simplifications]))
        subprocess.run(['node', str(ROOT / 'tools/titan_factory/simplify.mjs'), str(path)], check=True)
        for (entry, _, _, _), levels in zip(simplifications, json.loads(path.read_text()), strict=True):
            entry['lod'] = [pack.add(indices, '<u2') for indices in levels]
    rng = np.random.default_rng(77)
    noise = rng.normal(126, 28, (256, 256)).clip(0, 255).astype('uint8')
    tile = Image.fromarray(noise).filter(ImageFilter.GaussianBlur(.5))
    tile.save(output / 'pores.webp', quality=85, method=6)
    pack.write(output / 'shared.bin.gz')

    catalogue = []
    for profile in roster:
        spec = profile['shape']
        params = weights(spec)
        character = Pack()
        meshes = {}
        for key, (rest, positions, targets, prev, ids) in rests.items():
            if key.lower().startswith('hair_') and key.lower() != 'hair_' + profile['hair']:
                continue
            dst = rest + (blend(positions, targets, params) - prev)[ids]
            dst = shape_points(dst, spec)
            delta = np.rint((dst - rest) * 10000)
            if np.max(abs(delta)) > 32767 or not np.isfinite(delta).all():
                raise ValueError(f'Le déplacement de {profile["id"]} dépasse le format')
            meshes[key] = character.add(delta, '<i2')
            if key == 'Skin':
                body = dst
        colliders = collision(body, spec)
        layers = {**profile, 'mesh': meshes, 'physics': colliders,
                  'rig': rig_offsets(template, joints, params, spec)}
        catalogue.append(layers)
        character.write(output / (profile['id'] + '.bin.gz'))
        print(profile['id'], (output / (profile['id'] + '.bin.gz')).stat().st_size, 'octets', flush=True)
    result = {'version': 1, 'parts': shared, 'hair': hair_geometry, 'expressions': EXPRESSIONS, 'titans': catalogue}
    (output / 'catalog.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')) + '\n')
    expected = {p['id'] + '.bin.gz' for p in roster} | {'shared.bin.gz'}
    for old in output.glob('*.bin.gz'):
        if old.name not in expected:
            old.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', type=Path, default=ROOT / 'tools/titan_factory/titans.json')
    parser.add_argument('--output', type=Path, default=MODELS / 'titan-factory')
    parser.add_argument('--prototypes', action='store_true')
    args = parser.parse_args()
    roster = json.loads(args.config.read_text())
    ids = set()
    for profile in roster:
        name = profile['id']
        if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', name) or name in ids:
            parser.error(f'identifiant invalide ou dupliqué : {name!r}')
        if profile['hair'] not in (*HAIR, 'bald') or not 2 <= profile['height'] <= 20:
            parser.error(f'coiffure ou taille invalide : {name}')
        ids.add(name)
    export(roster[:3] if args.prototypes else roster, args.output)


if __name__ == '__main__':
    main()
