// Palco 3D: a foto real do produto vira um relevo, usando um mapa de profundidade
// (claro = perto, escuro = longe). WebGL puro, sem bibliotecas.

const VERTICE = `
attribute vec2 aUv;
uniform sampler2D uProf;
uniform mediump float uGiroX, uGiroY, uRelevo, uZoom, uProp;
varying vec2 vUv;
void main() {
  vUv = aUv;
  float d = texture2D(uProf, aUv).r;
  // o relevo some perto da borda, para a moldura ficar reta
  vec2 dist = min(aUv, 1.0 - aUv);
  float firme = smoothstep(0.0, 0.14, dist.x) * smoothstep(0.0, 0.14, dist.y);
  vec3 p = vec3((aUv.x - 0.5) * uProp, 0.5 - aUv.y, (d - 0.55) * uRelevo * uProp * firme);
  float cy = cos(uGiroY), sy = sin(uGiroY), cx = cos(uGiroX), sx = sin(uGiroX);
  p = vec3(cy * p.x + sy * p.z, p.y, cy * p.z - sy * p.x);
  p = vec3(p.x, cx * p.y - sx * p.z, sx * p.y + cx * p.z);
  float w = (2.3 - p.z) / 2.3;
  gl_Position = vec4(vec2(p.x / uProp, p.y) * 2.0 * uZoom, -p.z * 0.6 * w, w);
}`;

const FRAGMENTO = `
precision mediump float;
uniform sampler2D uFoto, uProf;
uniform float uTempo, uGiroY, uRelevo;
uniform mediump float uProp;
varying vec2 vUv;
void main() {
  float d = texture2D(uProf, vUv).r;
  float perto = smoothstep(0.22, 0.72, d);

  // fundo levemente desfocado, como numa câmera de cinema
  float r = (1.0 - perto) * 0.0065 * step(0.001, uRelevo);
  vec3 cor = texture2D(uFoto, vUv).rgb * 0.2;
  cor += texture2D(uFoto, vUv + vec2( r, 0.0)).rgb * 0.1;
  cor += texture2D(uFoto, vUv + vec2(-r, 0.0)).rgb * 0.1;
  cor += texture2D(uFoto, vUv + vec2(0.0,  r)).rgb * 0.1;
  cor += texture2D(uFoto, vUv + vec2(0.0, -r)).rgb * 0.1;
  cor += texture2D(uFoto, vUv + vec2( r,  r) * 0.75).rgb * 0.1;
  cor += texture2D(uFoto, vUv + vec2(-r,  r) * 0.75).rgb * 0.1;
  cor += texture2D(uFoto, vUv + vec2( r, -r) * 0.75).rgb * 0.1;
  cor += texture2D(uFoto, vUv + vec2(-r, -r) * 0.75).rgb * 0.1;
  cor *= mix(0.68, 1.03, perto);

  // reflexo de luz que passa pelo produto
  float faixa = vUv.x + vUv.y * 0.45 - mod(uTempo * 0.32 + uGiroY * 0.7, 3.4) + 0.5;
  cor += vec3(1.0, 0.9, 0.86) * exp(-faixa * faixa * 90.0) * 0.14 * perto;

  // cantos arredondados
  vec2 q = abs(vUv - 0.5) * vec2(uProp, 1.0) - (vec2(uProp, 1.0) * 0.5 - 0.045);
  float borda = length(max(q, 0.0)) - 0.045;
  float a = 1.0 - smoothstep(-0.004, 0.002, borda);
  if (a < 0.01) discard;
  gl_FragColor = vec4(cor * a, a);
}`;

const carregarImagem = (url) =>
  new Promise((ok, erro) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => erro(new Error(`Não carregou ${url}`));
    i.src = url;
  });

// Produto cadastrado pelo painel não tem mapa pronto: usa um volume suave no centro.
function profundidadeCurva() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 170);
  grad.addColorStop(0, '#d0d0d0');
  grad.addColorStop(0.55, '#999');
  grad.addColorStop(1, '#333');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

export function criarPalco(canvas, { calmo = false } = {}) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: true });
  if (!gl || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) return null;

  const sombreador = (tipo, fonte) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VERTICE));
  gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FRAGMENTO));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);

  // Malha de 180 x 180 quadrados.
  const N = 180;
  const pontos = new Float32Array((N + 1) * (N + 1) * 2);
  const indices = new Uint16Array(N * N * 6);
  for (let y = 0, k = 0; y <= N; y++) for (let x = 0; x <= N; x++) { pontos[k++] = x / N; pontos[k++] = y / N; }
  for (let y = 0, k = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const a = y * (N + 1) + x;
      const b = a + N + 1;
      indices.set([a, b, a + 1, a + 1, b, b + 1], k);
      k += 6;
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, pontos, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const aUv = gl.getAttribLocation(prog, 'aUv');
  gl.enableVertexAttribArray(aUv);
  gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

  const U = Object.fromEntries(
    ['uFoto', 'uProf', 'uGiroX', 'uGiroY', 'uRelevo', 'uZoom', 'uTempo', 'uProp'].map((n) => [n, gl.getUniformLocation(prog, n)]),
  );
  const texturas = [0, 1].map((unidade) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unidade);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) {
      gl.texParameteri(gl.TEXTURE_2D, p, v);
    }
    return t;
  });
  const enviar = (unidade, img) => {
    gl.activeTexture(gl.TEXTURE0 + unidade);
    gl.bindTexture(gl.TEXTURE_2D, texturas[unidade]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  };
  gl.uniform1i(U.uFoto, 0);
  gl.uniform1i(U.uProf, 1);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  let quadro = 0;
  let proporcao = 1; // largura / altura da foto
  let pedido = 0;
  let inicio = 0;
  let giro = { x: 0, y: 0 };
  let alvo = null; // posição escolhida pelo dedo/mouse
  let soltou = 0;
  let arrasto = null;

  function desenhar(agora) {
    quadro = requestAnimationFrame(desenhar);
    const t = (agora - inicio) / 1000;
    const escala = Math.min(devicePixelRatio || 1, 2);
    const largura = Math.round(canvas.clientWidth * escala);
    const altura = Math.round(canvas.clientHeight * escala);
    if (largura && (canvas.width !== largura || canvas.height !== altura)) {
      canvas.width = largura;
      canvas.height = altura;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);

    // entrada de cinema: o produto chega de longe, girando, e ganha volume
    const e = calmo ? 1 : 1 - Math.pow(1 - Math.min(t / 1.7, 1), 3);
    if (alvo && !arrasto && agora - soltou > 2200) alvo = null;
    const parado = calmo ? { x: 0, y: 0 } : { x: Math.sin(t * 0.8) * 0.09, y: Math.sin(t * 1.15) * 0.3 };
    const destino = alvo || parado;
    giro.x += (destino.x - giro.x) * 0.09;
    giro.y += (destino.y - giro.y) * 0.09;

    gl.uniform1f(U.uGiroX, giro.x);
    gl.uniform1f(U.uGiroY, giro.y + (1 - e) * -1.15);
    gl.uniform1f(U.uRelevo, 0.27 * e);
    gl.uniform1f(U.uZoom, 0.55 + 0.35 * e);
    gl.uniform1f(U.uTempo, calmo ? 0 : t);
    gl.uniform1f(U.uProp, proporcao);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }

  const limitar = (v, m) => Math.max(-m, Math.min(m, v));
  canvas.addEventListener('pointerdown', (ev) => {
    arrasto = { x: ev.clientX, y: ev.clientY, gx: giro.x, gy: giro.y };
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', (ev) => {
    const largura = canvas.clientWidth || 1;
    if (arrasto) {
      alvo = {
        x: limitar(arrasto.gx + ((ev.clientY - arrasto.y) / largura) * 1.1, 0.3),
        y: limitar(arrasto.gy + ((ev.clientX - arrasto.x) / largura) * 1.5, 0.48),
      };
    } else if (ev.pointerType === 'mouse') {
      const r = canvas.getBoundingClientRect();
      alvo = { x: ((ev.clientY - r.top) / r.height - 0.5) * 0.45, y: ((ev.clientX - r.left) / r.width - 0.5) * 0.75 };
      soltou = performance.now();
    }
  });
  for (const nome of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(nome, () => { arrasto = null; soltou = performance.now(); });
  }

  return {
    async mostrar(urlFoto, urlProf) {
      const meu = ++pedido;
      const [foto, prof] = await Promise.all([
        carregarImagem(urlFoto),
        urlProf ? carregarImagem(urlProf).catch(profundidadeCurva) : profundidadeCurva(),
      ]);
      if (meu !== pedido) return false; // a cliente já trocou de produto
      proporcao = foto.naturalWidth / foto.naturalHeight;
      enviar(0, foto);
      enviar(1, prof);
      giro = { x: 0, y: 0 };
      alvo = null;
      inicio = performance.now();
      cancelAnimationFrame(quadro);
      desenhar(inicio);
      return true;
    },
    parar() {
      pedido++;
      cancelAnimationFrame(quadro);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    },
  };
}
