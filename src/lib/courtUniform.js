import * as THREE from 'three';

// The sculpture has no UVs. Paint in rest-pose millimetres so the fabric,
// lettering and face stay attached through every skinned pose.
export function courtUniform() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 2048;
    const ctx = canvas.getContext('2d');
    ctx.translate(512, 2048);
    const purple = '#39166b';
    const gold = '#ffb51a';
    const white = '#fff9ed';
    const ink = '#251925';
    const skin = '#89472d';
    function band(x, top, width, height, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, -top, width, height);
    }
    function path(d, color, width) {
        const shape = new Path2D(d);
        ctx.fillStyle = ctx.strokeStyle = color;
        ctx.lineWidth = width || 1;
        if (width) ctx.stroke(shape);
        else ctx.fill(shape);
    }
    band(-512, 2048, 1024, 2048, skin);
    // Shaved scalp, brow, eyes and short goatee.
    path('M-90 -1850 Q0 -2010 90 -1850 L90 -1960 H-90Z', '#623425');
    path('M-35 -1751 Q0 -1722 35 -1751 L22 -1709 Q0 -1698 -22 -1709Z', '#482723');
    path('M-28 -1763 Q0 -1773 28 -1763 Q0 -1767 -28 -1763', '#46221d', 3);
    path('M-26 -1759 Q0 -1755 26 -1759', '#482020', 3);
    for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        path('M10 -1839 Q36 -1855 56 -1839 Q37 -1846 12 -1833Z', '#341a15');
        path('M15 -1827 Q31 -1835 47 -1828 Q32 -1822 15 -1827', '#d6ac8b');
        band(27, 1831, 8, 6, ink);
        path('M14 -1827 Q31 -1836 47 -1828', ink, 2);
        // Armhole piping and tapered side panels.
        path('M0 -1538 L91 -1662 L155 -1650 Q145 -1450 205 -1390 L193 -1130 L238 -595 H0Z', gold);
        const trim = 'M92 -1662 L0 -1538 M155 -1650 Q145 -1450 205 -1390 M0 -614 H235';
        path(trim, white, 25);
        path(trim, purple, 14);
        path('M190 -1410 L149 -1140 L188 -640 L235 -640 L194 -1130 L211 -1390Z', purple);
        path('M189 -1370 L155 -1140 L194 -640', white, 6);
        ctx.restore();
    }
    band(-195, 1135, 390, 25, '#e4920d');
    band(-195, 1130, 390, 5, purple);
    band(225, 1310, 240, 300, purple);
    band(250, 1030, 210, 12, gold);
    band(-450, 1040, 180, 34, white);
    band(-450, 1020, 180, 7, purple);
    band(-260, 590, 520, 320, '#241d31');
    band(-260, 270, 520, 160, white);
    band(-260, 246, 520, 11, purple);
    band(-260, 228, 520, 7, gold);
    band(-280, 123, 560, 123, purple);
    band(-280, 76, 560, 39, gold);
    band(-280, 37, 560, 37, white);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.fillStyle = purple;
    ctx.strokeStyle = white;
    ctx.lineWidth = 10;
    ctx.font = 'italic 900 82px Arial, sans-serif';
    ctx.strokeText('LAKERS', 0, -1424, 298);
    ctx.fillText('LAKERS', 0, -1424, 298);
    ctx.font = '900 236px Arial, sans-serif';
    ctx.lineWidth = 16;
    ctx.strokeText('24', 0, -1207, 236);
    ctx.fillText('24', 0, -1207, 236);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.78 });
}

export function projectUniform(geometry) {
    const positions = geometry.attributes.position;
    const uv = new Float32Array(positions.count * 2);
    for (let i = 0; i < positions.count; i++) {
        uv[2 * i] = 0.5 + positions.getX(i) / 1.024;
        uv[2 * i + 1] = positions.getY(i) / 2.048;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
