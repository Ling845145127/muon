/* =========================================================
   郵件附件的圖片 argus-images.js
   - Maria 轉寄信的兩張附件：部落格截圖、目擊照片（全部用程式畫，沒有圖檔）
   - 看圖視窗：滾輪對準滑鼠放大、拖曳、＋／－（跟監視器一樣的操作）
   ※ 部落格的文字都在下面的 ARGUS_BLOG，可以直接改
   ========================================================= */

const ARGUS_BLOG = {
    site: '深海奇聞錄',
    tagline: '收集七大洋的怪談與未解之謎',
    visitors: '004127',
    title: '太平洋深海百眼怪 Argus 再度甦醒？',
    meta: '2009/04/02　22:17　｜　分類：未解之謎',
    paragraphs: [
        '在太平洋中部克拉里昂海域的漁民與研究船之間，一直流傳著一個名字：The Argus。',
        '據說它的臉上有 127 隻眼睛。它靠近時，船上的儀器會一個接一個失靈；在它出手之前，海裡會先傳來一陣很長、很低的鳴聲。聽過那陣低鳴的人，都說自己變得焦躁不安，有人甚至開始對身邊的人起了殺意。',
        '2004 年，某個國際機構在那片海底蓋了一座設施。第一批下潛的潛水員回報，在燈光照不到的地方，看到「一整片會發光的眼睛」。之後，相關報告全部被封存。',
        '[photo]',
        '傳說 Argus 每五年醒來一次。今年，正好是第五年。',
        '最近一個月，已經有三艘船回報在那片海域聽見低鳴……',
        '它在看著我們。',
    ],
    caption: '▲ 網友提供，據說是 2004 年流出的畫面（原圖已被刪除）',
    comments: [
        ['海鷗不是鳥', '2009/04/02 23:40', '我叔叔在研究船上工作，他說真的聽過那個聲音，整艘船的人都睡不著'],
        ['路過', '2009/04/03 00:12', '假的吧，照片明顯是 P 的'],
        ['小魚乾', '2009/04/03 08:51', '五年前那次不是有一艘補給船失聯嗎……'],
        ['moonjelly', '2009/04/03 19:26', '今年真的是第五年欸　好毛'],
    ],
};

const ArgusImages = (() => {
    const cache = {};
    const FONT = '"Noto Sans TC", "Microsoft JhengHei", sans-serif';

    // 看起來像被轉寄很多次的 JPG：先縮小再壓縮
    function toJpeg(canvas, scale, quality) {
        const c = document.createElement('canvas');
        c.width = Math.round(canvas.width * scale);
        c.height = Math.round(canvas.height * scale);
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'low';
        g.drawImage(canvas, 0, 0, c.width, c.height);
        return { src: c.toDataURL('image/jpeg', quality), w: c.width, h: c.height };
    }

    // 簡單的亂數（每次畫出來都一樣）
    function rng(seed) {
        return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    }


    /* ---------- 目擊照片：黑暗裡的未知生物（12/13 使用者選的 H1） ----------
       身體幾乎全黑，靠擋住後面的燈光和海雪看出形狀；
       被燈照到的只有不規則的尖牙、觸手的邊緣和散在身上的眼睛 */
    const W = 640, H = 480;
    function dot(g, x, y, r, core, mid) {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, core); gr.addColorStop(0.3, mid); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }

// 1D 平滑雜訊（讓輪廓不規則）
function noise1(R,n){const v=Array.from({length:n+2},()=>R()*2-1);return t=>{t=((t%1)+1)%1*n;const i=Math.floor(t),f=t-i,s=f*f*(3-2*f);return v[i]*(1-s)+v[i+1]*s;};}
function fbm1(R){const a=noise1(R,5),b=noise1(R,13),c=noise1(R,31);return t=>a(t)*0.6+b(t)*0.3+c(t)*0.15;}
// 不規則的團塊：中心、半徑、拉長、旋轉、雜訊
function blob(R,cx,cy,rx,ry,rot,amp){const f=fbm1(R);const p=new Path2D();for(let i=0;i<=180;i++){const t=i/180,a=t*Math.PI*2,r=1+f(t)*amp;const x=Math.cos(a)*rx*r,y=Math.sin(a)*ry*r;const X=cx+x*Math.cos(rot)-y*Math.sin(rot),Y=cy+x*Math.sin(rot)+y*Math.cos(rot);i?p.lineTo(X,Y):p.moveTo(X,Y);}p.closePath();return p;}
// 觸手：沿著彎曲路徑、越來越細，邊緣抖動
function tendril(R,k,x,y,ang,len,w0,curl,style){const f=fbm1(R);let a=ang;const pts=[];for(let i=0;i<=40;i++){const t=i/40;a+=curl/40+f(t)*0.25;x+=Math.cos(a)*len/40;y+=Math.sin(a)*len/40;pts.push([x,y,w0*(1-t)**1.3]);}
 k.fillStyle=style;k.beginPath();pts.forEach(([x,y,w],i)=>{const n=pts[Math.min(i+1,40)],d=Math.atan2(n[1]-y,n[0]-x)+Math.PI/2;i?k.lineTo(x+Math.cos(d)*w,y+Math.sin(d)*w):k.moveTo(x+Math.cos(d)*w,y+Math.sin(d)*w);});
 for(let i=40;i>=0;i--){const [x,y,w]=pts[i],n=pts[Math.min(i+1,40)],d=Math.atan2(n[1]-y,n[0]-x)+Math.PI/2;k.lineTo(x-Math.cos(d)*w,y-Math.sin(d)*w);}k.fill();return pts;}
function argusCreature(seed,opt){const R=rng(seed);const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const LX=W*0.26,LY=H*0.56;
 g.fillStyle='#020505';g.fillRect(0,0,W,H);
 const lamp=g.createRadialGradient(LX,LY,0,LX,LY,W*0.6);lamp.addColorStop(0,'rgba(105,135,126,.5)');lamp.addColorStop(0.5,'rgba(35,52,49,.25)');lamp.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=lamp;g.fillRect(0,0,W,H);
 // 擋光的身體：幾個不規則的團塊疊在一起＋觸手
 const occ=document.createElement('canvas');occ.width=W;occ.height=H;const o=occ.getContext('2d');const sh='rgba(1,3,3,.9)';
 const main=blob(R,W*0.66,H*0.46,W*0.2,H*0.24,-0.35,0.35);o.fillStyle=sh;o.fill(main);
 o.fill(blob(R,W*0.84,H*0.36,W*0.2,H*0.3,0.2,0.4));o.fill(blob(R,W*0.55,H*0.62,W*0.1,H*0.09,0.4,0.5));
 // 翼／膜：破破爛爛的一大片，往左上張開
 const mem=new Path2D();const fe=fbm1(R);const pts=[];for(let i=0;i<=60;i++){const t=i/60;const a=-2.9+t*1.9;const r=W*(0.42+fe(t)*0.12)*(1-Math.abs(t-0.45)*0.6);pts.push([W*0.66+Math.cos(a)*r,H*0.38+Math.sin(a)*r*0.75]);}
 mem.moveTo(W*0.62,H*0.42);pts.forEach(p=>mem.lineTo(...p));mem.closePath();o.fillStyle='rgba(1,3,3,.55)';o.fill(mem);
 const tents=[];for(let i=0;i<opt.tent;i++){tents.push(tendril(R,o,W*(0.55+R()*0.25),H*(0.55+R()*0.12),Math.PI*(0.5+R()*0.5),W*(0.25+R()*0.35),6+R()*10,(R()-0.5)*3,sh));}
 g.drawImage(occ,0,0);
 // 海雪：被擋住的地方不畫
 const od=o.getImageData(0,0,W,H).data;
 for(let i=0;i<150;i++){const x=R()*W|0,y=R()*H|0;if(od[(y*W+x)*4+3]>120)continue;const near=Math.max(0,1-Math.hypot(x-LX,y-LY)/(W*0.55));const r=0.8+R()*3;dot(g,x,y,r*2.2,`rgba(210,225,215,${.06+near*.45})`,`rgba(160,180,175,${.02+near*.12})`);}
 // 被燈照到的部分（另一層，最後再扭曲、模糊）
 const lit=document.createElement('canvas');lit.width=W;lit.height=H;const k=lit.getContext('2d');
 // 膜的骨：不規則、斷斷續續
 for(let r=0;r<7;r++){const p=pts[Math.floor(R()*60)];k.strokeStyle=`rgba(105,130,122,${.06+R()*.14})`;k.lineWidth=0.8+R()*1.5;k.setLineDash([10+R()*30,4+R()*14]);k.beginPath();k.moveTo(W*0.62,H*0.42);k.quadraticCurveTo((W*0.62+p[0])/2+(R()-0.5)*60,(H*0.42+p[1])/2+(R()-0.5)*60,p[0],p[1]);k.stroke();}
 k.setLineDash([]);
 // 膜的破邊：只有靠近燈的一段有反光
 k.strokeStyle='rgba(120,145,137,.22)';k.lineWidth=1.5;k.beginPath();pts.slice(0,34).forEach((p,i)=>i?k.lineTo(...p):k.moveTo(...p));k.stroke();
 // 身體邊緣朝燈的那側：一段不完整的反光
 k.save();k.clip(main);const rg=k.createRadialGradient(W*0.44,H*0.46,0,W*0.44,H*0.46,W*0.2);rg.addColorStop(0,'rgba(110,138,130,.22)');rg.addColorStop(1,'rgba(0,0,0,0)');k.fillStyle=rg;k.fillRect(0,0,W,H);k.restore();
 // 嘴：不規則的裂口，好幾排長短方向都不一樣的牙
 const mx=W*0.5,my=H*0.5;const slit=blob(R,mx,my,W*0.075,H*0.045,0.25,0.6);k.fillStyle='rgba(0,0,0,.92)';k.fill(slit);
 for(let i=0;i<opt.teeth;i++){const a=R()*Math.PI*2;const rr=0.7+R()*0.5;const x=mx+Math.cos(a)*W*0.075*rr,y=my+Math.sin(a)*H*0.05*rr;
  const ang=Math.atan2(my-y,mx-x)+(R()-0.5)*1.1;const len=(R()<0.15?H*0.11:H*(0.02+R()*0.05));const near=Math.max(.2,1-(x-LX)/(W*0.45));const w=0.8+R()*2;
  const ex=x+Math.cos(ang)*len,ey=y+Math.sin(ang)*len,bend=(R()-0.5)*len*0.5;const gr=k.createLinearGradient(x,y,ex,ey);gr.addColorStop(0,`rgba(225,232,222,${.8*near})`);gr.addColorStop(1,`rgba(160,175,168,${.05})`);
  k.fillStyle=gr;k.beginPath();k.moveTo(x-Math.sin(ang)*w,y+Math.cos(ang)*w);k.quadraticCurveTo((x+ex)/2+Math.sin(ang)*bend,(y+ey)/2-Math.cos(ang)*bend,ex,ey);k.lineTo(x+Math.sin(ang)*w,y-Math.cos(ang)*w);k.fill();}
 // 觸手上靠燈的一側：淡淡的反光
 tents.forEach(p=>{k.strokeStyle='rgba(110,135,128,.16)';k.lineWidth=1.2;k.beginPath();p.slice(0,28).forEach(([x,y],i)=>i?k.lineTo(x-3,y-2):k.moveTo(x-3,y-2));k.stroke();});
 // 眼睛：大小不一、有的成對有的單顆，散在身上
 const eyeList=[];for(let i=0;i<opt.eyes;i++){const x=W*(0.52+R()*0.42),y=H*(0.18+R()*0.5);if(od[((y|0)*W+(x|0))*4+3]<120)continue;const s=0.5+R()**3*3,al=0.15+R()*0.6;const pair=R()<0.5;const dx=2.5+s*2,dy=(R()-0.5)*2;
  if(opt.clearEyes){eyeList.push([x,y,s,al,pair,dx,dy]);continue;}
  dot(k,x,y,s*3,`rgba(232,244,230,${al})`,`rgba(140,195,185,${al*0.35})`);if(pair)dot(k,x+dx,y+dy,s*3,`rgba(232,244,230,${al})`,`rgba(140,195,185,${al*0.35})`);}
 // 扭曲：一排一排橫向錯開，像水的折射
 const warp=document.createElement('canvas');warp.width=W;warp.height=H;const wg=warp.getContext('2d');const wf=fbm1(R);
 for(let y=0;y<H;y+=2){wg.drawImage(lit,0,y,W,2,wf(y/H)*opt.warp,y,W,2);}
 // 動態模糊
 g.save();for(let i=0;i<opt.mb;i++){g.globalAlpha=i?0.5/(i+1):1;g.drawImage(warp,-i*opt.mbx,-i*opt.mby);}g.restore();
 // 雜訊、暗角、整體壓暗
 const img=g.getImageData(0,0,W,H),d=img.data;for(let i=0;i<d.length;i+=4){const v=(R()-0.5)*50;d[i]=d[i]*opt.dark+v;d[i+1]=d[i+1]*opt.dark+v;d[i+2]=d[i+2]*opt.dark+v;}g.putImageData(img,0,0);
 const vg=g.createRadialGradient(W/2,H/2,H*0.2,W/2,H/2,W*0.72);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.88)');g.fillStyle=vg;g.fillRect(0,0,W,H);
 g.font='22px Consolas,monospace';g.fillStyle='rgba(220,200,150,.75)';g.textAlign='right';g.fillText('2004 08 17',W-24,H-22);
 const b=document.createElement('canvas');b.width=W;b.height=H;const bg=b.getContext('2d');bg.filter=`blur(${opt.blur}px)`;bg.drawImage(c,0,0);
 if(opt.clearEyes){ // 眼睛最後才畫：不跟著扭曲和動態模糊，只稍微糊一點
  const e=document.createElement('canvas');e.width=W;e.height=H;const eg=e.getContext('2d');
  const eye=(x,y,s,al)=>{const r=s*opt.eyeScale;dot(eg,x,y,r*4.5,`rgba(150,210,195,${al*0.35})`,`rgba(90,170,160,${al*0.15})`);dot(eg,x,y,r*1.6,`rgba(245,250,240,${Math.min(1,al*1.5)})`,`rgba(200,235,225,${al})`);};
  eyeList.forEach(([x,y,s,al,pair,dx,dy])=>{eye(x,y,s,al);if(pair)eye(x+dx*opt.eyeScale*0.7,y+dy,s,al);});
  bg.filter='blur(0.7px)';bg.globalCompositeOperation='lighter';bg.drawImage(e,0,0);bg.drawImage(e,-2,-0.6);bg.globalCompositeOperation='source-over';}
 const s=document.createElement('canvas');s.width=W/2.4;s.height=H/2.4;s.getContext('2d').drawImage(b,0,0,s.width,s.height);const u=document.createElement('canvas');u.width=W;u.height=H;u.getContext('2d').drawImage(s,0,0,W,H);return u;}

    const PHOTO_OPT = { tent: 5, teeth: 70, eyes: 90, warp: 6, mb: 6, mbx: 4, mby: 1.5, blur: 1.6, dark: 0.95, clearEyes: true, eyeScale: 1.3 };
    const creatureCanvas = () => cache.creature || (cache.creature = argusCreature(202, PHOTO_OPT));

    function photo() {
        if (!cache.photo) cache.photo = toJpeg(creatureCanvas(), 1, 0.45);
        return cache.photo;
    }

    /* ---------- 部落格截圖 ---------- */
    function wrap(g, text, maxW) {
        const lines = [];
        let line = '';
        for (const ch of text) {
            if (g.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
            else line += ch;
        }
        if (line) lines.push(line);
        return lines;
    }

    function blog() {
        if (cache.blog) return cache.blog;
        const B = ARGUS_BLOG;
        const S = 2;                               // 先用兩倍大小畫，字比較清楚
        const W = 720;
        const c = document.createElement('canvas');
        c.width = W * S; c.height = 1500 * S;      // 先給足夠的高度，畫完再裁掉
        const g = c.getContext('2d');
        g.scale(S, S);
        const ink = '#2a2f30', dim = '#7a8384', accent = '#2f7f76';
        g.textBaseline = 'top';

        // 背景
        g.fillStyle = '#d9dedd';
        g.fillRect(0, 0, W, 1500);

        // 瀏覽器網址列（截圖的感覺）
        g.fillStyle = '#c3c9c8';
        g.fillRect(0, 0, W, 30);
        g.fillStyle = '#f4f6f5';
        g.fillRect(70, 7, W - 90, 16);
        g.fillStyle = dim;
        g.font = `11px ${FONT}`;
        g.fillText('http://blog.deepsea-tales.net/archives/2009/04/argus.html', 78, 9);
        g.fillStyle = '#9aa2a1';
        [14, 30, 46].forEach(x => { g.beginPath(); g.arc(x, 15, 5, 0, Math.PI * 2); g.fill(); });

        // 頁首
        g.fillStyle = '#1f3a3d';
        g.fillRect(0, 30, W, 86);
        g.fillStyle = '#e8efee';
        g.font = `500 26px ${FONT}`;
        g.fillText(B.site, 32, 50);
        g.fillStyle = '#9fbab6';
        g.font = `12px ${FONT}`;
        g.fillText(B.tagline, 34, 86);
        g.textAlign = 'right';
        g.fillText('訪客人數　' + B.visitors, W - 32, 86);
        g.textAlign = 'left';
        g.fillStyle = '#2c4b4e';
        g.fillRect(0, 116, W, 26);
        g.fillStyle = '#c8d8d6';
        g.font = `12px ${FONT}`;
        ['首頁', '未解之謎', '海洋生物', '沉船傳說', '留言板'].forEach((t, i) => g.fillText(t, 32 + i * 76, 122));

        // 文章卡片
        const x0 = 24, cw = W - 48, px = 28;
        let y = 162;
        const top = y;
        g.fillStyle = '#f4f6f5';
        g.fillRect(x0, top, cw, 1300);             // 高度最後再補畫邊框

        y += 24;
        g.fillStyle = ink;
        g.font = `500 22px ${FONT}`;
        wrap(g, B.title, cw - px * 2).forEach(l => { g.fillText(l, x0 + px, y); y += 32; });
        g.fillStyle = dim;
        g.font = `12px ${FONT}`;
        g.fillText(B.meta, x0 + px, y + 2);
        y += 28;
        g.fillStyle = '#d3d8d7';
        g.fillRect(x0 + px, y, cw - px * 2, 1);
        y += 20;

        g.font = `15px ${FONT}`;
        const lh = 26;
        B.paragraphs.forEach(p => {
            if (p === '[photo]') {
                const pw = 420, ph = 315;
                const ix = x0 + (cw - pw) / 2;
                g.drawImage(creatureCanvas(), ix, y, pw, ph);
                g.strokeStyle = '#b9c0bf';
                g.strokeRect(ix - 0.5, y - 0.5, pw + 1, ph + 1);
                y += ph + 8;
                g.fillStyle = dim;
                g.font = `12px ${FONT}`;
                g.textAlign = 'center';
                g.fillText(B.caption, x0 + cw / 2, y);
                g.textAlign = 'left';
                g.font = `15px ${FONT}`;
                y += 34;
                return;
            }
            const last = p === B.paragraphs[B.paragraphs.length - 1];
            g.fillStyle = last ? '#8a3a36' : ink;
            if (last) g.font = `500 15px ${FONT}`;
            wrap(g, p, cw - px * 2).forEach(l => { g.fillText(l, x0 + px, y); y += lh; });
            if (last) g.font = `15px ${FONT}`;
            y += 12;
        });

        y += 4;
        g.fillStyle = dim;
        g.font = `12px ${FONT}`;
        g.fillText('引用（12）　｜　轉寄給朋友　｜　留言（' + B.comments.length + '）', x0 + px, y);
        y += 30;

        // 留言區
        g.fillStyle = '#e6eae9';
        const cTop = y;
        g.fillRect(x0 + px, y, cw - px * 2, 10);   // 先佔位，最後補背景
        y += 14;
        const rows = [];
        B.comments.forEach(([name, time, text]) => {
            g.font = `13px ${FONT}`;
            const lines = wrap(g, text, cw - px * 2 - 28);
            rows.push({ name, time, lines, y });
            y += 22 + lines.length * 22 + 12;
        });
        g.fillStyle = '#e6eae9';
        g.fillRect(x0 + px, cTop, cw - px * 2, y - cTop);
        rows.forEach(r => {
            g.fillStyle = accent;
            g.font = `500 13px ${FONT}`;
            g.fillText(r.name, x0 + px + 14, r.y);
            const nameW = g.measureText(r.name).width;
            g.fillStyle = dim;
            g.font = `11px ${FONT}`;
            g.fillText(r.time, x0 + px + 14 + nameW + 14, r.y + 2);
            g.fillStyle = ink;
            g.font = `13px ${FONT}`;
            r.lines.forEach((l, i) => g.fillText(l, x0 + px + 14, r.y + 22 + i * 22));
        });
        y += 20;

        // 卡片邊框、裁切（卡片下面多畫的部分蓋回背景色）
        g.fillStyle = '#d9dedd';
        g.fillRect(0, y + 1, W, 1500);
        g.strokeStyle = '#c6cccb';
        g.strokeRect(x0 + 0.5, top + 0.5, cw - 1, y - top);
        const H = y + 24;
        const out = document.createElement('canvas');
        out.width = W * S; out.height = H * S;
        out.getContext('2d').drawImage(c, 0, 0, W * S, H * S, 0, 0, W * S, H * S);
        cache.blog = toJpeg(out, 0.75, 0.55);
        return cache.blog;
    }

    const draw = { blog, photo };
    return {
        get: id => (draw[id] ? draw[id]() : null),
    };
})();

/* ---------- 看圖視窗 ---------- */
function openImageViewer(name, img) {
    if (typeof MuonAudio !== 'undefined') MuonAudio.tick();
    openWindow({
        label: name,
        width: 760,
        wide: true,
        render: body => {
            const make = (tag, cls, text) => {
                const e = document.createElement(tag);
                if (cls) e.className = cls;
                if (text !== undefined) e.textContent = text;
                return e;
            };
            const app = make('div', 'imgv');
            const bar = make('div', 'imgv-bar');
            const zoomText = make('span', 'imgv-zoom mono');
            const hint = make('span', 'imgv-name');
            const minus = make('button', 'imgv-btn', '－');
            const plus = make('button', 'imgv-btn', '＋');
            const fit = make('button', 'imgv-btn wide', '符合視窗');
            [minus, plus, fit].forEach(b => { b.type = 'button'; });
            minus.setAttribute('aria-label', '縮小');
            plus.setAttribute('aria-label', '放大');
            bar.append(hint, zoomText, minus, plus, fit);
            const stage = make('div', 'imgv-stage');
            const pic = make('img', 'imgv-img');
            pic.src = img.src;
            pic.alt = name;
            pic.draggable = false;
            stage.appendChild(pic);
            app.append(bar, stage);
            body.appendChild(app);

            // 位置：scale＋左上角的位移
            let scale = 1, minScale = 1, ox = 0, oy = 0, scrollMode = false;
            const clamp = () => {
                const sw = stage.clientWidth, sh = stage.clientHeight;
                const w = img.w * scale, h = img.h * scale;
                ox = w <= sw ? (sw - w) / 2 : Math.min(0, Math.max(sw - w, ox));
                oy = h <= sh ? (sh - h) / 2 : Math.min(0, Math.max(sh - h, oy));
            };
            const apply = () => {
                clamp();
                pic.style.transform = `translate(${ox}px, ${oy}px) scale(${scale})`;
                zoomText.textContent = Math.round(scale * 100) + '%';
                stage.classList.toggle('can-drag', img.w * scale > stage.clientWidth || img.h * scale > stage.clientHeight);
            };
            const zoomAt = (s, fx, fy) => {
                s = Math.max(minScale, Math.min(4, s));
                ox = fx - (fx - ox) * (s / scale);
                oy = fy - (fy - oy) * (s / scale);
                scale = s;
                apply();
            };
            const fitView = () => {
                // 寬圖（截圖）先對齊寬度，從最上面開始看；照片整張放進來
                minScale = Math.min(stage.clientWidth / img.w, stage.clientHeight / img.h, 1);
                scale = Math.min(stage.clientWidth / img.w, 1);
                scrollMode = img.h * scale > stage.clientHeight;   // 長截圖：滾輪用來捲動
                hint.textContent = scrollMode ? '滾輪捲動　Ctrl＋滾輪放大　拖曳移動' : '滾輪放大　拖曳移動';
                ox = 0; oy = 0;
                apply();
            };
            requestAnimationFrame(fitView);

            const center = () => [stage.clientWidth / 2, stage.clientHeight / 2];
            plus.addEventListener('click', () => zoomAt(scale * 1.25, ...center()));
            minus.addEventListener('click', () => zoomAt(scale / 1.25, ...center()));
            fit.addEventListener('click', fitView);
            stage.addEventListener('wheel', e => {
                e.preventDefault();
                const r = stage.getBoundingClientRect();
                if (e.ctrlKey || !scrollMode) {
                    zoomAt(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top);
                } else {
                    // 長截圖：滾輪先捲動，Ctrl＋滾輪才放大
                    oy -= e.deltaY;
                    apply();
                }
            }, { passive: false });
            let drag = null;
            stage.addEventListener('pointerdown', e => {
                drag = { x: e.clientX, y: e.clientY, ox, oy };
                stage.setPointerCapture(e.pointerId);
                stage.classList.add('dragging');
            });
            stage.addEventListener('pointermove', e => {
                if (!drag) return;
                ox = drag.ox + e.clientX - drag.x;
                oy = drag.oy + e.clientY - drag.y;
                apply();
            });
            const end = () => { drag = null; stage.classList.remove('dragging'); };
            stage.addEventListener('pointerup', end);
            stage.addEventListener('pointercancel', end);
        },
    });
}
