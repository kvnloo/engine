export default /* glsl */`
// pow(x, 5) implemented as multiplies to avoid the log2/exp2 pair pow compiles to
float pow5(float x) {
    float x2 = x * x;
    return x2 * x2 * x;
}

// Schlick's approximation
vec3 getFresnel(
        float cosTheta, 
        float gloss, 
        vec3 specularity
#if defined(LIT_IRIDESCENCE)
        , vec3 iridescenceFresnel, 
        float iridescenceIntensity
#endif
    ) {
    float fresnel = pow5(1.0 - saturate(cosTheta));
    float glossSq = gloss * gloss;

    // F90 is 1 for any dielectric F0 (>= ~0.02 summed over rgb) and falls to F0 as F0 reaches 0,
    // so a black specular map gives no reflection at any angle
    vec3 f90 = max(specularity, vec3(glossSq * saturate(dot(specularity, vec3(50.0 * 0.33)))));
    vec3 ret = specularity + (f90 - specularity) * fresnel;

#if defined(LIT_IRIDESCENCE)
    return mix(ret, iridescenceFresnel, iridescenceIntensity);
#else
    return ret;
#endif    
}

float getFresnelCC(float cosTheta) {
    float fresnel = pow5(1.0 - saturate(cosTheta));
    return 0.04 + (1.0 - 0.04) * fresnel;
}
`;
