const gl = byId("gl").getContext("webgl", {
	antialias: false,
	alpha: false,
});

let vertexHeader = `
  precision highp float;
  uniform vec4 C;
  uniform vec4 R;
  uniform vec4 P;
  uniform vec2 O;
  vec4 pj(vec3 p){
    vec2 q=p.xy-C.xy;
    float X=q.x*R.x+q.y*R.y,Y=q.y*R.x-q.x*R.y,w=C.z+Y*R.w-p.z*R.z;
    return vec4(X*P.x/P.y+O.x*w,(Y*R.z+p.z*R.w)*P.x+O.y*w,0.,w);
  }
`;
const noiseShader = `
  float h1(vec2 p){
    p=fract(p*vec2(.1031,.1030));
    p+=dot(p,p.yx+33.33);
    return fract((p.x+p.y)*p.y);
  }
  float vn(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);
  }
  float fb(vec2 p){
    float a=.5,s=0.;
    for(int i=0;i<4;i++){
      s+=a*vn(p);
      p=mat2(1.6,1.2,-1.2,1.6)*p+7.;
      a*=.5;
    }
    return s;
  }
`;

function createProgram(v, f) {
	let p = gl.createProgram();
	[
		[gl.VERTEX_SHADER, v],
		[gl.FRAGMENT_SHADER, f],
	].forEach(([t, s]) => {
		const o = gl.createShader(t);
		gl.shaderSource(o, s);
		gl.compileShader(o);
		if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
			console.error(gl.getShaderInfoLog(o));
		}
		gl.attachShader(p, o);
	});
	gl.linkProgram(p);
	const u = {};
	for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
		let a = gl.getActiveUniform(p, i).name;
		u[a] = gl.getUniformLocation(p, a);
	}
	return {
		p,
		u,
	};
}


const createBuffer = (d, t = gl.STATIC_DRAW) => {
	let b = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, b);
	gl.bufferData(gl.ARRAY_BUFFER, d, t);
	return b;
};

function bindAttributes(p, b, l) {
	for (let i = 0; i < 4; i++) {
		gl.disableVertexAttribArray(i);
	}
	gl.bindBuffer(gl.ARRAY_BUFFER, b);
	const n = l.reduce((a, x) => a + x[1], 0) * 4;
	let o = 0;
	for (const [k, c] of l) {
		const i = gl.getAttribLocation(p.p, k);
		if (i >= 0) {
			gl.enableVertexAttribArray(i);
			gl.vertexAttribPointer(i, c, gl.FLOAT, false, n, o);
		}
		o += c * 4;
	}
}

let warpProgram;
let starProgram;
let cloudProgram;
let pulsarProgram;
let fieldProgram;
let blitProgram;
let skyProgram;
let starBuffer;
let dustBuffer;
let quadBuffer;
let skyBuffer;
let flowBuffer;
let loopBuffer;
let sparkBuffer;
let loopCount = 0;
let sparkCount = 0;
let cloudTexture;
let pulsarTarget;
let pulsarTexture;
let pulsarWidth = 0;
let pulsarHeight = 0;
let dustCount = 0;
let skyCount = 0;
let starData;
let gasStream = [];
let gasData;
let renderQuality = 1;
let slowness = 0;
const starLayout = [
	["p", 4],
	["q", 4],
	["c", 3],
];

function setupWebGL() {
	starProgram = createProgram(
		vertexHeader +
			`
  attribute vec4 p,q;
  attribute vec3 c;
  uniform float T,Z,K,F,E,N;
  uniform vec4 U,A;
  varying vec4 v;
  varying float g;
  void main(){
    float a=q.y*F,cs=cos(a),sn=sin(a);
    vec2 w2=p.xy+vec2(p.z*cs-p.w*sn,p.z*sn+p.w*cs);
    gl_Position=pj(vec3(w2,q.x));
    float w=gl_Position.w;
    float h=fract(sin(dot(p.xy+p.zw,vec2(12.9898,78.233)))*43758.5453),fl=pow(max(0.,sin(T*(.12+h*.3)+h*400.)),90.);
    float s=q.z*(1.+fl*1.6)*Z/w*2.6,lo=K*(1.25+q.z*.5);
    g=smoothstep(8.,26.,s);
    gl_PointSize=min(max(s,lo),120.*K);
    vec4 k=(vec4(length(w2))-U)/(80.+U*.05);
    float wave=dot(exp(-k*k),A);
    v=vec4(c,q.w*(.82+.18*sin(T*(1.+h*2.)+h*90.)+fl*1.5+wave+N)*clamp(s/lo*.8+E,0.,1.));
  }
`,
		`
  precision mediump float;
  varying vec4 v;
  varying float g;
  void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float r=length(q);
    if(r>1.)discard;
    float core=smoothstep(.34,.12,r),halo=pow(1.-r,2.6)*.6,sp=max(0.,1.-abs(q.x)*14.)*(1.-abs(q.y))+max(0.,1.-abs(q.y)*14.)*(1.-abs(q.x));
    vec3 col=mix(v.rgb*smoothstep(1.,.1,r),v.rgb*halo+mix(v.rgb,vec3(1.),.75)*core+v.rgb*sp*.3,g);
    gl_FragColor=vec4(col*v.a,1.);
  }
`,
	);
	cloudProgram = createProgram(
		vertexHeader +
			`
  attribute vec2 q;
  uniform float S;
  varying vec2 t,m;
  void main(){
    t=q*.5+.5;
    m=q*S;
    gl_Position=pj(vec3(m,0.));
  }
`,
		`
  precision highp float;
  uniform sampler2D X;
  uniform float A,T,L,H,E,W;
  uniform vec3 G;
  varying vec2 t,m;
  ${noiseShader}
  void main(){
    vec3 b=texture2D(X,vec2(t.x,1.-t.y)).rgb;
    if(b.r+b.g+b.b<.006)discard;
    float r=length(m),a=T*.0009;
    vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*m;
    vec2 w=vec2(fb(p*.011+T*.013),fb(p*.011+31.-T*.011));
    float big=fb(p*.0085+w*1.9+T*.006),fine=fb(p*.04+w*3.2-T*.018),ridge=1.-abs(2.*fb(p*.018+w*2.4+T*.009)-1.);
    float d=smoothstep(.2,.78,big)*1.25+.12;
    d*=.42+fine*1.15;
    d*=1.-.5*smoothstep(.62,1.,ridge);
    float lum=dot(b,vec3(.33));
    b=max(vec3(0.),mix(vec3(lum),b,1.75));
    vec3 hue=.5+.5*cos(6.2832*(vec3(0.,.33,.62)+w.x*1.5+big*.7+r*.0006)+vec3(3.6,3.2,1.2));
    b=mix(b,lum*hue*vec3(1.9,1.35,2.1),.3+.32*L);
    vec3 c=b*d*1.5+b.brg*pow(fine,3.)*.8*smoothstep(.5,.85,big);
    if(L>0.)c*=1.+L*(fb(p*.17+w*6.+T*.03)-.5)*1.3;
    float q=r*.0032;
    c+=G*d*(exp(-q*1.7)*(.1+.4*H)+pow(abs(cos(atan(m.y,m.x)-W)),40.)*exp(-q*1.1)*(.14+.3*E)*smoothstep(50.,230.,r));
    gl_FragColor=vec4((1.-exp(-c*A*1.15)),1.);
  }
`,
	);
	skyProgram = createProgram(
		`
  attribute vec4 p;
  uniform vec2 M;
  uniform float K,T;
  varying float a;
  varying float b;
  void main(){
    vec2 q=fract(p.xy+M*p.w)*2.-1.;
    gl_Position=vec4(q*1.02,0.,1.);
    gl_PointSize=K*p.z;
    a=p.w*(.75+.25*sin(T*(1.+p.x*2.)+p.y*50.));
    b=p.x;
  }
`,
		`
  precision mediump float;
  varying float a,b;
  void main(){
    float r=length(gl_PointCoord*2.-1.);
    gl_FragColor=vec4(mix(vec3(.7,.82,1.),vec3(1.,.82,.66),step(.8,fract(b*7.)))*max(0.,1.-r)*(.2+a*.6),1.);
  }
`,
	);
	// two beams, sweeps around like a lighthouse
	// i have no clue how this works with no errors
	pulsarProgram = createProgram(
		`
  attribute vec2 q;
  uniform vec4 B;
  varying vec2 n;
  void main(){
    n=B.xy+(q*.5+.5)*B.zw;
    gl_Position=vec4(q,0.,1.);
  }
`,
		`
  precision highp float;
  varying vec2 n;
  uniform vec4 R;
  uniform vec3 C,M,G;
  uniform vec2 O;
  uniform float T,Y,H,E,A,S;
  ${noiseShader}
  float h3(vec3 p){
    p=fract(p*.1031);
    p+=dot(p,p.zyx+31.32);
    return fract((p.x+p.y)*p.z);
  }
  float n3(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 e=vec2(1,0);
    return mix(mix(mix(h3(i),h3(i+e.xyy),f.x),mix(h3(i+e.yxy),h3(i+e.xxy),f.x),f.y),mix(mix(h3(i+e.yyx),h3(i+e.xyx),f.x),mix(h3(i+e.yxx),h3(i+1.),f.x),f.y),f.z);
  }
  void main(){
    vec3 up=vec3(0.,R.y,R.x),v=normalize(vec3((n.x-O.x)*R.z,0.,0.)+up*(n.y-O.y)*R.w+vec3(0.,R.x,-R.y)),p=C,W=vec3(1.),I=pow(G,vec3(1.45));
    float b=dot(p,v),c2=max(0.,dot(p,p)-b*b),d=b<0.?sqrt(c2):length(p);
    if(d>16.){
      gl_FragColor=vec4(0.);
      return;
    }
    float rad=.9+.07*H,ts=1e9,a=.8*smoothstep(9.,1.2,d),e=max(0.,d-rad);
    vec3 col=vec3(0.),near=p-v*b;
    if(c2<rad*rad&&b<0.){
      ts=-b-sqrt(rad*rad-c2);
      vec3 q=(p+v*ts)/rad;
      float f=max(0.,dot(q,-v)),k=n3(q*4.+T*.3)*.55+n3(q*10.-T*.6)*.45,pole=pow(abs(dot(q,M)),14.);
      col=mix(mix(I,W,.6)*2.,mix(I,W,.72)*4.,smoothstep(.05,.9,f+(k-.5)*.8*f))*(1.+.35*H)+W*pole*3.*f;
      a=1.;
    }
    else col+=mix(mix(I,W,.6),I,smoothstep(0.,.55,e))*exp(-e*3.1)*(2.+.75*H);
    col+=I*((.42+.3*H+.2*E)/(1.+e*e*1.7)+.1*exp(-e*.36)*(1.+E+1.1*H));
    float sx=abs(near.x),sy=abs(dot(near,up));
    col+=mix(I,W,.45)*(exp(-sy*17.-sx*.62)+exp(-sx*17.-sy*.95)*.7)*(.42+.65*H)*step(b,0.);
    float t0=-p.z/v.z;
    if(t0>0.&&t0<ts){
      vec3 m=p+v*t0;
      float r=length(m.xy),g=atan(m.y,m.x)+Y+2.1*log(r+.2)-T*.14;
      float w=n3(vec3(cos(g)*2.6,sin(g)*2.6,r*1.15-T*.35))*.58+n3(vec3(cos(g)*6.,sin(g)*6.,r*2.8-T*.7))*.42;
      w=smoothstep(.34,.8,w);
      float rim=smoothstep(1.1,2.4,r)*exp(-r*.24)*smoothstep(15.,9.,r),band=.6+.4*sin(r*3.1-T*1.1);
      float shock=exp(-pow((r-1.2-A*10.)/(.3+A*1.1),2.))*exp(-A*1.7)*S;
      vec3 z=mix(mix(mix(I,W,.55),I,smoothstep(1.,3.2,r)),G*G*vec3(.9,.7,1.)+vec3(.05,.03,.12),smoothstep(3.6,10.,r));
      float l=rim*(w*band*(1.2+.45*E+.2*H)+.06);
      col+=z*l*1.3+mix(I,W,.35)*shock*rim*2.1;
      a=max(a,min(.86,l*.9));
    }
    float bm=dot(v,M),dn=max(1.-bm*bm,.015),pm=dot(p,M),q=(pm-bm*b)/dn,t=bm*q-b,L=length(p+v*t-M*q),z=abs(q);
    if(t>0.&&t<ts){
      float w=.13+z*(.07+.025*E),k=exp(-L*L/(w*w)),core=exp(-L*L/(w*w*.1)),st=.7+.3*n3(vec3(z*1.1-T*5.,L/w*2.,sign(q)*7.));
      float f=exp(-z/(4.8+3.8*E+1.8*H))*smoothstep(.45,1.3,z)*smoothstep(16.,9.,z),x=min(2.2,1./sqrt(dn)),shot=exp(-pow((z-.8-A*17.)/(.8+A*2.),2.))*exp(-A*1.5)*S;
      col+=(I*k*.95+mix(I,W,.75)*core*.95)*st*f*x*(.85+.5*E+.35*H)+mix(I,W,.45)*k*shot*1.35*smoothstep(16.,10.,z);
    }
    float face=abs(dot(M,normalize(p)));
    col+=mix(I,W,.4)*pow(face,70.)*(1.*exp(-d*.5)+.3*exp(-d*.18));
    col=1.-exp(-col*1.15);
    float ed=1.-smoothstep(10.5,16.,d);
    gl_FragColor=vec4(col*ed,a*ed);
  }
`,
	);
	fieldProgram = createProgram(
		vertexHeader +
			`
  attribute vec4 f;
  attribute vec2 h;
  uniform float W,T,J,Z,K,Q,H,E,A,S,F;
  uniform vec3 I;
  uniform vec2 D;
  varying float v,a;
  vec3 loop(float t){
    float u=.3+t*2.5416,n=sin(u),r=f.x*n*n*J,c=cos(.78),s=sin(.78);
    vec3 p=vec3(r*n*cos(f.y),r*n*sin(f.y),r*cos(u));
    p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);
    c=cos(W);
    s=sin(W);
    return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);
  }
  void main(){
    float t=Q>.5?fract(f.z+T*f.w):f.z,e=min(t,1.-t)*2.;
    vec3 p=loop(t),d=p-I;
    float l=length(d),b=dot(-I,d)/l,q=sqrt(max(0.,dot(I,I)-b*b)),s=16.5*J;
    v=0.;
    gl_Position=pj(p);
    float w=gl_Position.w;
    if(Q>.5){
      gl_PointSize=clamp(h.y*J*Z/w*2.6,1.4*K,34.*K);
      a=h.x*(.5+.7*E+.6*H)*smoothstep(0.,.16,e);
    }
    else{
      vec4 g=pj(loop(t+.01));
      vec2 y=(g.xy/g.w-gl_Position.xy/w)*vec2(D.x/D.y,1.);
      y=normalize(vec2(-y.y,y.x)+1e-7)*vec2(D.y/D.x,1.);
      gl_Position.xy+=y*f.w*max(1.6*K,1.15*J*Z/w)*2./D.y*w;
      v=f.w;
      float run=(e-A*1.5)*4.2;
      a=(.12+.14*E+.16*H)*mix(1.,.3,e)*smoothstep(0.,.1,e)+S*exp(-run*run)*exp(-A*1.1)*.5*smoothstep(0.,.14,e);
    }
    a*=F*(1.-(1.-smoothstep(s*.92,s*1.06,q))*step(b,l))*step(1.,w);
  }
`,
		`
  precision highp float;
  uniform vec3 G;
  uniform float Q;
  varying float v,a;
  void main(){
    float k=exp(-v*v*5.);
    if(Q>.5)k=pow(max(0.,1.-length(gl_PointCoord*2.-1.)),1.8)*1.5;
    gl_FragColor=vec4(mix(pow(G,vec3(1.3)),vec3(1.),.12+.3*Q)*k*a,1.);
  }
`,
	);
	blitProgram = createProgram(
		`
  attribute vec2 q;
  uniform vec4 B;
  varying vec2 t;
  void main(){
    t=q*.5+.5;
    gl_Position=vec4(B.xy+(q*.5+.5)*B.zw,0.,1.);
  }
`,
		`
  precision mediump float;
  uniform sampler2D X;
  varying vec2 t;
  void main(){
    gl_FragColor=texture2D(X,t);
  }
`,
	);
	warpProgram = createProgram(
		`
  attribute vec2 q;
  varying vec2 t;
  void main(){
    t=q;
    gl_Position=vec4(q,0.,1.);
  }
`,
		`
  precision highp float;
  varying vec2 t;
  uniform float J,P,F,A;
  ${noiseShader}
  void main(){
    vec2 p=vec2(t.x*A,t.y);
    float r=length(p)+.0001,a=atan(p.y,p.x)/6.28318+.5;
    vec3 c=vec3(0.);
    for(int i=0;i<4;i++){
      float fi=float(i),n=70.+fi*47.,x=a*n,k=mod(floor(x),n),h=h1(vec2(k,fi*9.+3.)),h2=h1(vec2(k+40.,fi*5.+1.));
      float d=(.16+.1*fi)/r+P*(1.1+h*.9)+h*17.,f=fract(d),len=.12+.8*J,line=smoothstep(1.-len,1.,f)*smoothstep(1.,.97,f),w=1.-smoothstep(.03+.09*h2,.3,abs(fract(x)-.5));
      vec3 hue=mix(vec3(.45,.7,1.),mix(vec3(1.),vec3(.85,.55,1.),step(.86,h2)),h2*.8);
      c+=hue*line*w*step(.5,h)*smoothstep(.02,.5,r)*(.35+h*.6);
    }
    float core=exp(-r*(9.-5.*J))*J;
    c+=vec3(.5,.72,1.)*core*.95+vec3(.12,.2,.5)*fb(vec2(abs(a-.5)*18.,.5/r+P*1.5))*J*smoothstep(1.4,.1,r);
    c*=smoothstep(0.,.35,J);
    c=mix(c,vec3(.62,.78,1.),F*.62);
    gl_FragColor=vec4(min(c,vec3(1.)),clamp(J*.93+F,0.,1.));
  }
`,
	);
	quadBuffer = createBuffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
	pulsarTexture = gl.createTexture();
	pulsarTarget = gl.createFramebuffer();
	let k = [];
	for (let i = 0; i < 2200; i++) {
		k.push(random(), random(), 0.9 + random() * random() * 2.6, random());
	}
	skyBuffer = createBuffer(new Float32Array(k));
	skyCount = 2200;
	gl.enable(gl.BLEND);
}
function setupTarget(t, f, w, h) {
	gl.bindTexture(gl.TEXTURE_2D, t);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
	for (const [a, b] of [
		[gl.TEXTURE_MIN_FILTER, gl.LINEAR],
		[gl.TEXTURE_MAG_FILTER, gl.LINEAR],
		[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
		[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
	]) {
		gl.texParameteri(gl.TEXTURE_2D, a, b);
	}
	gl.bindFramebuffer(gl.FRAMEBUFFER, f);
	gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
}


function resizePulsar(w, h) {
	w = Math.max(64, Math.round(w / 16) * 16);
	h = Math.max(64, Math.round(h / 16) * 16);
	if (w !== pulsarWidth || h !== pulsarHeight) {
		setupTarget(pulsarTexture, pulsarTarget, (pulsarWidth = w), (pulsarHeight = h));
	}
}
let softTexture;
let softTarget;
let softWidth = 0;
let softHeight = 0;

function resizeClouds(w, h) {
	if (!softTexture) {
		softTexture = gl.createTexture();
		softTarget = gl.createFramebuffer();
	}
	if (w !== softWidth || h !== softHeight) {
		setupTarget(softTexture, softTarget, (softWidth = w), (softHeight = h));
	}
}
let armPaths = [];
function buildArmPaths() {
	armPaths = arms.map((_, a) => {
		const g = genres.filter((x) => x.a === a).sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y));
		let f = g[0];
		const an = Math.atan2(f.y, f.x);
		const P = [
			[Math.cos(an - 2.1) * 95, Math.sin(an - 2.1) * 95],
			[Math.cos(an - 1.2) * 140, Math.sin(an - 1.2) * 140],
			[Math.cos(an - 0.55) * 205, Math.sin(an - 0.55) * 205],
			...g.map((p) => [p.x, p.y]),
		];
		const e = P[P.length - 1];
		let ea = Math.atan2(e[1], e[0]);
		let er = Math.hypot(...e);
		P.push([Math.cos(ea + 0.1) * (er + 90), Math.sin(ea + 0.1) * (er + 90)]);
		let o = [];
		for (let i = 0; i < P.length - 1; i++) {
			const A = P[i - 1] || P[i];
			let B = P[i];
			const C = P[i + 1];
			const E = P[i + 2] || C;
			for (let j = 0; j < 20; j++) {
				const t = j / 20;
				const t2 = t * t;
				let t3 = t2 * t;
				o.push(
					[0, 1].map(
						(k) => 0.5 * (2 * B[k] + (C[k] - A[k]) * t + (2 * A[k] - 5 * B[k] + 4 * C[k] - E[k]) * t2 + (3 * B[k] - A[k] - 3 * C[k] + E[k]) * t3),
					),
				);
			}
		}
		return o;
	});
}
let nebulaRadius = 2050;

// just kept changing numbers till it looked good
function paintNebula() {
	nebulaRadius = galaxyRadius * 1.16;
	let N = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
	const canvas = element("canvas", {
		width: N,
		height: N,
	});
	let g = canvas.getContext("2d");
	const R = nebulaRadius;
	const u = galaxyRadius / 1170;
	const to = (v) => ((v / R + 1) * N) / 2;
	g.fillStyle = "#000";
	g.fillRect(0, 0, N, N);
	const blob = (col, s = 64) => {
		const b = element("canvas", {
			width: s,
			height: s,
		});
		const x = b.getContext("2d");
		const q = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
		q.addColorStop(0, col + "ff");
		q.addColorStop(0.4, col + "55");
		q.addColorStop(1, col + "00");
		x.fillStyle = q;
		x.fillRect(0, 0, s, s);
		return b;
	};
	const put = (b, x, y, r, a) => {
		g.globalAlpha = a;
		g.drawImage(b, to(x) - ((r / R) * N) / 2, to(-y) - ((r / R) * N) / 2, (r / R) * N, (r / R) * N);
	};
	g.globalCompositeOperation = "lighter";
	const blue = blob("#4a63b8");
	let pale = blob("#a9c8ff");
	const pink = blob("#ff4f7e");
	put(blue, 0, 0, galaxyRadius * 1.08, 0.13);
	put(blue, 0, 0, 430, 0.3);
	put(pale, 0, 0, 230, 0.16);
	armPaths.forEach((p, a) => {
		const tint = blob(armColors[a]);
		const neighbour = blob(armColors[(a + 1) % armColors.length]);
		p.forEach((q, i) => {
			let k = i / p.length;
			const rr = Math.hypot(q[0], q[1]);
			const f = (1 - k * 0.3) * Math.min(1, (rr / (620 * u)) ** 1.5 + 0.06);
			put(blue, q[0] + randomSpread() * 60, q[1] + randomSpread() * 60, (120 + random() * 70) * u, 0.012 * f);
			for (let j = 0; j < 5; j++) {
				put(
					random() < 0.12 ? pale : random() < 0.2 ? neighbour : tint,
					q[0] + randomSpread() * 38,
					q[1] + randomSpread() * 38,
					(14 + random() * 34) * u,
					0.05 * f,
				);
			}
			if (random() < 0.12) {
				put(pink, q[0] + randomSpread() * 40, q[1] + randomSpread() * 40, 10 + random() * 24, 0.3);
			}
		});
	});
	cloudTexture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, cloudTexture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, canvas);
	gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
	const d = [];
	const per = isWideScreen() ? 13 : 6;
	armPaths.forEach((p, a) => {
		const t = hexToRgb(armColors[a]);
		p.forEach((q, i) => {
			const k = i / p.length;
			for (let j = 0; j < per; j++) {
				const s = 34 + 34 * k;
				const m = random();
				const o = 3 + random() * 16;
				let h = random() * 6.28;
				d.push(
					q[0] + randomSpread() * s,
					q[1] + randomSpread() * s,
					Math.cos(h) * o,
					Math.sin(h) * o,
					randomSpread() * 26,
					(random() - 0.75) * 0.12,
					0.1 + random() * 0.36,
					0.14 + random() * 0.34,
					0.62 + t[0] * 0.3 * m,
					0.7 + t[1] * 0.25 * m,
					0.85 + t[2] * 0.15 * m,
				);
			}
		});
	});
	for (let i = 0; i < (isWideScreen() ? 7000 : 3000); i++) {
		const r = 100 + Math.abs(randomSpread()) * 300;
		const a = random() * 6.283;
		d.push(
			0,
			0,
			Math.cos(a) * r,
			Math.sin(a) * r,
			randomSpread() * 20 * Math.max(0.2, 1 - r / 330),
			(-3.2 / Math.pow(r, 0.9)) * 0.55,
			0.3 * random() + 0.1,
			0.3 * random() + 0.1,
			0.72,
			0.84,
			1,
		);
	}
	dustCount = d.length / 11;
	dustBuffer = createBuffer(new Float32Array(d));
	gasStream = Array.from(
		{
			length: isWideScreen() ? 2600 : 900,
		},
		() => {
			const a = Math.floor(random() * armPaths.length);
			return {
				a,
				t: random() * armPaths[a].length,
				v: 0.7 + random() * 1.5,
				o: randomSpread() * 20,
				z: randomSpread() * 9,
				m: 0.3 + random() * 0.55,
				c: hexToRgb(armColors[a]),
			};
		},
	);
	gasData = new Float32Array(gasStream.length * 11);
	flowBuffer = createBuffer(gasData, gl.DYNAMIC_DRAW);
	const loops = [];
	const specks = [];
	const cuts = 44;
	for (const L of [58, 98, 150]) {
		for (let i = 0; i < 9; i++) {
			let k = ((i + (L === 98 ? 0.5 : 0)) * 6.2832) / 9;
			for (let j = 0; j < cuts; j++) {
				for (const [a, b] of [
					[0, -1],
					[1, -1],
					[0, 1],
					[0, 1],
					[1, -1],
					[1, 1],
				]) {
					loops.push(L, k, (j + a) / cuts, b, 0, 0);
				}
			}
		}
	}
	for (let i = 0; i < (isWideScreen() ? 1300 : 600); i++) {
		const L = [58, 98, 150][Math.floor(random() * 3)];
		specks.push(
			L * (1 + randomSpread() * 0.035),
			((Math.floor(random() * 9) + (L === 98 ? 0.5 : 0)) * 6.2832) / 9 + randomSpread() * 0.06,
			random(),
			(0.045 + random() * 0.07) * (random() < 0.5 ? -1 : 1),
			0.25 + random() * 0.75,
			0.22 + random() * 0.34,
		);
	}
	loopBuffer = createBuffer(new Float32Array(loops));
	loopCount = loops.length / 6;
	sparkBuffer = createBuffer(new Float32Array(specks));
	sparkCount = specks.length / 6;
}

let beamTilt = 0.78;
const beamAxis = (w) => [Math.sin(beamTilt) * Math.cos(w), Math.sin(beamTilt) * Math.sin(w), Math.cos(beamTilt)];

function updateGasStream(dt) {
	let k = 0;
	for (const f of gasStream) {
		const P = armPaths[f.a];
		const sp = 1 + 9 * ramp(f.t, 60, 0);
		f.t += f.v * dt * sp;
		if (f.t > P.length - 2) {
			f.t = random() * 2;
		}
		const i = Math.min(P.length - 2, Math.floor(f.t));
		const e = f.t - i;
		let A = P[i];
		const B = P[i + 1];
		let x = A[0] + (B[0] - A[0]) * e;
		const y = A[1] + (B[1] - A[1]) * e;
		const l = Math.hypot(x, y) || 1;
		const o = f.o * Math.min(1, l / 300);
		gasData.set(
			[
				x + (x / l) * o,
				y + (y / l) * o,
				0,
				0,
				f.z,
				0,
				f.m,
				0.55 * Math.min(1, (P.length - f.t) / 25) * (0.35 + 0.65 * ramp(l, 90, 130)),
				0.6 + f.c[0] * 0.4,
				0.65 + f.c[1] * 0.35,
				0.75 + f.c[2] * 0.25,
			],
			k,
		);
		k += 11;
	}
	gl.bindBuffer(gl.ARRAY_BUFFER, flowBuffer);
	gl.bufferSubData(gl.ARRAY_BUFFER, 0, gasData);
}

const spareStars = 240;
function writeStar(i) {
	const artist = artists[i];
	const genre = genres[artist.g];
	const f = ramp(artist.fame, 18, 96);
	let k = 0.02 + 0.3 * f * f;
	let c = genre.rgb;
	starData.set(
		[genre.x, genre.y, artist.ox, artist.oy, artist.z, genre.w, 0.42 + 1.35 * f * f, 0.42 + 0.58 * Math.sqrt(f), ...c.map((v) => v + (1 - v) * k)],
		i * 11,
	);
}

function buildStarBuffer() {
	starData = new Float32Array((artists.length + spareStars) * 11);
	artists.forEach((_, i) => writeStar(i));
	starBuffer = createBuffer(starData, gl.DYNAMIC_DRAW);
}

const pulsarReach = 280;
const pulsarScale = () => 1 + 0.8 * ramp(camera.l, 6.6, 7.6);

function drawScene(T, dt) {
	const J = pulsarScale();
	let reach = pulsarReach * J;
	let hp = project(0, 0);
	const X0 = -camera.x * cosTurn - camera.y * sinTurn;
	const Y0 = camera.x * sinTurn - camera.y * cosTurn;
	let eye = [-X0, -cameraDistance * sinTilt - Y0, cameraDistance * cosTilt];
	const far = Math.hypot(...eye);
	let box = null;
	if (far < reach * 1.05) {
		box = [-1, -1, 2, 2];
	} else if (hp) {
		const h = ((focalLength * reach) / Math.sqrt(far * far - reach * reach)) * 1.15;
		const x = (hp[0] / viewWidth) * 2 - 1;
		const y = 1 - (hp[1] / viewHeight) * 2;
		const x0 = Math.max(-1, x - h / aspect);
		const x1 = Math.min(1, x + h / aspect);
		let y0 = Math.max(-1, y - h);
		const y1 = Math.min(1, y + h);
		if (x1 > x0 && y1 > y0 && h * viewHeight > 8) {
			box = [x0, y0, x1 - x0, y1 - y0];
		}
	}
	if (box) {
		const w = ((box[2] * viewWidth) / 2) * pixelRatio;
		const h = ((box[3] * viewHeight) / 2) * pixelRatio;
		const k = Math.min(1, Math.sqrt((1.9e6 * renderQuality * renderQuality) / (w * h)));
		let u = pulsarProgram.u;
		let m = beamAxis(beat.spin - camera.w);
		resizePulsar(w * k, h * k);
		gl.bindFramebuffer(gl.FRAMEBUFFER, pulsarTarget);
		gl.viewport(0, 0, pulsarWidth, pulsarHeight);
		gl.disable(gl.BLEND);
		gl.useProgram(pulsarProgram.p);
		bindAttributes(pulsarProgram, quadBuffer, [["q", 2]]);
		gl.uniform4f(u.B, ...box);
		gl.uniform4f(u.R, sinTilt, cosTilt, aspect / focalLength, 1 / focalLength);
		gl.uniform3f(u.C, ...eye.map((v) => (v * 16) / reach));
		gl.uniform3f(u.M, ...m);
		gl.uniform3f(u.G, ...beat.tint);
		gl.uniform2f(u.O, offsetX, offsetY);
		gl.uniform1f(u.T, reducedMotion ? 0 : T % 7000);
		gl.uniform1f(u.Y, camera.w);
		gl.uniform1f(u.H, beat.hit);
		gl.uniform1f(u.E, beat.level);
		gl.uniform1f(u.A, beat.age);
		gl.uniform1f(u.S, beat.power);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.enable(gl.BLEND);
	}
	let dk = gl.canvas.width / viewWidth;
	gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
	gl.clearColor(0.01, 0.013, 0.03, 1);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.blendFunc(gl.ONE, gl.ONE);
	gl.useProgram(skyProgram.p);
	bindAttributes(skyProgram, skyBuffer, [["p", 4]]);
	gl.uniform2f(skyProgram.u.M, -(camera.x * 0.00009 + camera.w * 0.12), -camera.y * 0.00009);
	gl.uniform1f(skyProgram.u.K, dk);
	gl.uniform1f(skyProgram.u.T, T);
	gl.drawArrays(gl.POINTS, 0, skyCount);
	const un = (p) => {
		gl.useProgram(p.p);
		gl.uniform4f(p.u.C, camera.x, camera.y, cameraDistance, 0);
		gl.uniform4f(p.u.R, cosTurn, sinTurn, cosTilt, sinTilt);
		gl.uniform4f(p.u.P, focalLength, aspect, 0, 0);
		gl.uniform2f(p.u.O, offsetX, offsetY);
	};
	if (cloudTexture) {
		let cw = Math.max(16, gl.canvas.width >> 1);
		let ch = Math.max(16, gl.canvas.height >> 1);
		resizeClouds(cw, ch);
		gl.bindFramebuffer(gl.FRAMEBUFFER, softTarget);
		gl.viewport(0, 0, cw, ch);
		gl.clear(gl.COLOR_BUFFER_BIT);
		un(cloudProgram);
		bindAttributes(cloudProgram, quadBuffer, [["q", 2]]);
		gl.bindTexture(gl.TEXTURE_2D, cloudTexture);
		gl.uniform1f(cloudProgram.u.S, nebulaRadius);
		gl.uniform1f(cloudProgram.u.T, reducedMotion ? 0 : T);
		gl.uniform1f(cloudProgram.u.L, ramp(camera.l, 6.2, 5));
		gl.uniform3f(cloudProgram.u.G, ...beat.tint);
		gl.uniform1f(cloudProgram.u.H, beat.hit);
		gl.uniform1f(cloudProgram.u.E, beat.level);
		gl.uniform1f(cloudProgram.u.W, beat.spin);
		gl.uniform1f(
			cloudProgram.u.A,
			(0.3 + 0.62 * ramp(camera.l, 4.4, 6.6) - 0.34 * ramp(camera.l, 6.9, 7.7)) * (1 - 0.45 * ramp(camera.t, 0.95, 1.35)),
		);
		gl.clearColor(0, 0, 0, 1);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
		gl.useProgram(blitProgram.p);
		bindAttributes(blitProgram, quadBuffer, [["q", 2]]);
		gl.bindTexture(gl.TEXTURE_2D, softTexture);
		gl.uniform4f(blitProgram.u.B, -1, -1, 2, 2);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}
	un(starProgram);
	gl.uniform1f(starProgram.u.T, reducedMotion ? 0 : T);
	gl.uniform1f(starProgram.u.F, phase);
	const zoomedOut = ramp(camera.l, 5.2, 6.6);
	gl.uniform4f(starProgram.u.U, ...beat.rings.map((q) => q[0]));
	gl.uniform4f(starProgram.u.A, ...beat.rings.map((q) => q[1] * zoomedOut * Math.exp(-q[0] / 1500)));
	gl.uniform1f(starProgram.u.N, beat.hit * 0.3 * (1 - zoomedOut));
	gl.uniform1f(starProgram.u.Z, (focalLength * viewHeight * dk) / 2);
	gl.uniform1f(starProgram.u.K, dk);
	gl.uniform1f(starProgram.u.E, 0.3 - 0.2 * ramp(camera.l, 6, 7.6));
	if (dustCount) {
		bindAttributes(starProgram, dustBuffer, starLayout);
		gl.drawArrays(gl.POINTS, 0, dustCount);
	}
	if (starBuffer) {
		bindAttributes(starProgram, starBuffer, starLayout);
		gl.drawArrays(gl.POINTS, 0, artists.length);
	}
	if (gasStream.length) {
		if (!reducedMotion) {
			updateGasStream(dt);
		}
		bindAttributes(starProgram, flowBuffer, starLayout);
		gl.drawArrays(gl.POINTS, 0, gasStream.length);
	}
	if (box) {
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		gl.useProgram(blitProgram.p);
		bindAttributes(blitProgram, quadBuffer, [["q", 2]]);
		gl.bindTexture(gl.TEXTURE_2D, pulsarTexture);
		gl.uniform4f(blitProgram.u.B, ...box);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		if (camera.l < 7.55) {
			un(fieldProgram);
			const u = fieldProgram.u;
			let FL = [
				["f", 4],
				["h", 2],
			];
			gl.blendFunc(gl.ONE, gl.ONE);
			gl.uniform1f(u.W, beat.spin);
			gl.uniform1f(u.T, beat.run);
			gl.uniform1f(u.J, J);
			gl.uniform1f(u.Z, (focalLength * viewHeight * dk) / 2);
			gl.uniform1f(u.K, dk);
			gl.uniform1f(u.H, beat.hit);
			gl.uniform1f(u.E, beat.level);
			gl.uniform1f(u.A, beat.age);
			gl.uniform1f(u.S, beat.power);
			gl.uniform1f(u.F, ramp(camera.l, 7.55, 6.5));
			gl.uniform3f(u.I, eye[0] * cosTurn - eye[1] * sinTurn, eye[0] * sinTurn + eye[1] * cosTurn, eye[2]);
			gl.uniform2f(u.D, gl.canvas.width, gl.canvas.height);
			gl.uniform3f(u.G, ...beat.tint);
			bindAttributes(fieldProgram, loopBuffer, FL);
			gl.uniform1f(u.Q, 0);
			gl.drawArrays(gl.TRIANGLES, 0, loopCount);
			bindAttributes(fieldProgram, sparkBuffer, FL);
			gl.uniform1f(u.Q, 1);
			gl.drawArrays(gl.POINTS, 0, sparkCount);
		}
	}
	if (lightSpeed.v > 0.004 || lightSpeed.f > 0.004) {
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		gl.useProgram(warpProgram.p);
		bindAttributes(warpProgram, quadBuffer, [["q", 2]]);
		gl.uniform1f(warpProgram.u.J, lightSpeed.v);
		gl.uniform1f(warpProgram.u.P, lightSpeed.p);
		gl.uniform1f(warpProgram.u.F, lightSpeed.f);
		gl.uniform1f(warpProgram.u.A, viewWidth / viewHeight);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	}
}

let lightSpeed = {
	on: false,
	v: 0,
	p: 0,
	f: 0,
};

function updateLightSpeed(dt) {
	lightSpeed.v += ((lightSpeed.on ? 1 : 0) - lightSpeed.v) * (1 - Math.exp(-dt * (lightSpeed.on ? 0.7 + lightSpeed.v * 3 : 3)));
	if (!lightSpeed.on && lightSpeed.v < 0.004) {
		lightSpeed.v = 0;
	}
	lightSpeed.p = (lightSpeed.p + dt * (0.15 + lightSpeed.v * lightSpeed.v * 2.1)) % 1000;
	lightSpeed.f = Math.max(0, lightSpeed.f - dt * 1.5);
}
