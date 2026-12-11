import { expect } from 'chai';

import glsl from '../../../src/scene/shader-lib/glsl/chunks/lit/frag/fresnelSchlick.js';
import wgsl from '../../../src/scene/shader-lib/wgsl/chunks/lit/frag/fresnelSchlick.js';

// getFresnel is Schlick's approximation, F = F0 + (F90 - F0) * (1 - cos)^5. F90 used to be capped at
// max(F0), so a grey (dielectric) F0 had no Fresnel rise. The F90 line of each chunk is evaluated here.
const f90Of = (source, type) => {
    const line = source.match(new RegExp(`${type}\\s+f90.*?=\\s*(.+);`));
    expect(line, 'F90 line in chunk').to.not.equal(null);
    return line[1].replace(/vec3f\(/g, 'vec3(');
};

// scalars broadcast, so the expression runs on arrays as in the shader
const lift = fn => (...args) => {
    const n = Math.max(...args.map(a => (Array.isArray(a) ? a.length : 1)));
    return Array.from({ length: n }, (_, i) => fn(...args.map(a => (Array.isArray(a) ? a[i] : a))));
};
const vec3 = x => [x, x, x];
const max = lift(Math.max);
const saturate = lift(x => Math.min(1, Math.max(0, x)));
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

const f90 = (expr, specularity, gloss) => {
    const glossSq = gloss * gloss;
    // eslint-disable-next-line no-new-func
    return new Function('max', 'vec3', 'saturate', 'dot', 'specularity', 'glossSq', `return ${expr};`)(
        max, x => (Array.isArray(x) ? x : vec3(x)), saturate, dot, specularity, glossSq
    );
};

describe('Lit fresnelSchlick chunk', function () {

    const chunks = [['GLSL', glsl, 'vec3'], ['WGSL', wgsl, 'let']];

    it('has the same F90 in GLSL and WGSL', function () {
        expect(f90Of(wgsl, 'let')).to.equal(f90Of(glsl, 'vec3'));
    });

    for (const [language, source, type] of chunks) {
        const expr = f90Of(source, type);

        it(`raises dielectric F90 to 1 at full gloss, in ${language}`, function () {
            expect(f90(expr, vec3(0.04), 1)).to.deep.equal([1, 1, 1]);
        });

        it(`scales F90 with gloss squared, in ${language}`, function () {
            expect(f90(expr, vec3(0.04), 0.5)[0]).to.be.closeTo(0.25, 1e-6);
        });

        it(`gives no reflection for a black specular map, in ${language}`, function () {
            expect(f90(expr, vec3(0), 1)).to.deep.equal([0, 0, 0]);
        });

        it(`never drops F90 below F0, in ${language}`, function () {
            expect(f90(expr, [1, 0.8, 0.5], 0)).to.deep.equal([1, 0.8, 0.5]);
        });
    }
});
