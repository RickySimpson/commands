'use strict';

// A small CPU-projected ruled surface. Only the space between the two DOM
// endpoints is rasterized. Both text runs stay selectable, accessible HTML.
export default function createRibbon() {
    const canvas = document.getElementById('ribbon');
    const workspace = canvas.closest('.workspace');
    const ctx = canvas.getContext('2d');
    const list = document.getElementById('commandsContainer');
    const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
    const lerp = (a,b,t) => a + (b-a)*t;
    const smooth = t => t*t*(3-2*t);
    const tau = Math.PI * 2;
    let current, frame = 0, until = 0, closing, shine = -1;

    // Cross sections of a tapered ribbon. A cubic turns back in X while
    // advancing in Z, revealing the underside between the two vertical folds.
    function mesh(start, end, inline, reveal) {
        const dx = end.x-start.x, dy = end.y-start.y;
        const fold = inline ? 1 : smooth(clamp((Math.abs(dy)/start.h-.55)/1.8));
        const reach = inline ? Math.min(48, innerWidth*.095) : dx * (.34+fold*1.58);
        const depth = clamp(Math.abs(dy)*.48+45, 48, 156);
        const focal = 920;
        const count = Math.max(2,Math.ceil(reveal*Math.min(164,54+Math.hypot(dx,dy)*.32)));
        const strip = [];
        for (let i=0; i<=count; i++) {
            const t = reveal*i/count, u = 1-t, f = smooth(t);
            const arch = Math.sin(Math.PI*t);
            const x = start.x + f*dx + 3*t*u*reach*(inline ? 1 : u-t);
            // Both seams are tangent to the horizontal faces. Ease the twist
            // in from zero so neither edge forms a crease at the join.
            const y = start.y + f*dy;
            const z = -depth*(1-f) + arch*depth*.27;
            const scale = focal/(focal-z);
            const twist = Math.sin(tau*f)*(.26+.21*fold);
            const half = lerp(start.h,end.h,f)*.5/scale;
            // Tilt the transverse axis in space and project both edges.
            const edge = s => {
                const shift = s*half*Math.sin(twist);
                const k = focal/(focal-z-shift);
                return {
                    x:x + (x-start.x-dx*.5)*(k/scale-1) +
                        (inline ? -s*half*.52*arch : -.22*shift*Math.sign(dy)),
                    y:y + s*half*Math.cos(twist)*k,
                    z:z+shift
                };
            };
            strip.push({a:edge(-1), b:edge(1), t, x, y, z});
        }
        return strip;
    }

    function fill(points, color) {
        ctx.beginPath();
        ctx.moveTo(points[0].x,points[0].y);
        for (let i=1;i<points.length;i++) ctx.lineTo(points[i].x,points[i].y);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }
    function path(part) {
        return [...part.map(p=>p.a), ...part.map(p=>p.b).reverse()];
    }
    function highlight(part, key, color, width) {
        ctx.beginPath();
        for (const p of part) ctx.lineTo(p[key].x,p[key].y);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.stroke();
    }
    function paintFace(part, back) {
        if (part.length < 2) return;
        const outline = path(part);
        // Lower bevel is a second skin displaced below the colored surface.
        ctx.save();
        ctx.translate(0,1.1);
        fill(outline,'#011443');
        ctx.restore();
        fill(outline,back ? '#011549' : '#0037c8');
        ctx.save();
        ctx.clip();
        for (let i=1;i<part.length;i++) {
            const p=part[i-1], q=part[i], t=p.t;
            const x=q.x-p.x, y=q.y-p.y, z=q.z-p.z;
            const a=p.b.x-p.a.x, b=p.b.y-p.a.y, c=p.b.z-p.a.z;
            // Normal from the centerline tangent and transverse edge vector.
            const nx=y*c-z*b, ny=z*a-x*c, nz=x*b-y*a;
            const len=Math.hypot(nx,ny,nz)||1;
            const light=Math.abs((-.69*nx-.21*ny+.69*nz)/len);
            const sheen=Math.pow(light,14)*Math.sin(Math.PI*t);
            const flash = shine<0 ? 0 : Math.exp(-Math.pow((t-shine)*8,2));
            const k=smooth(t), rim=Math.sin(Math.PI*t);
            const foldLight=Math.exp(-(((t-.135)*15)**2))+.86*Math.exp(-(((t-.84)*13)**2));
            const glow = sheen*54 + flash*82 + foldLight*98;
            const rgb = back ? [3,17+light*40,65+light*104] :
                [6*k+glow*.28,69-35*k+light*28*rim+glow,236-127*k+rim*63+glow*1.65];
            const color='rgb('+rgb.map(n=>Math.round(n)).join(',')+')';
            // Subpixel overlap between adjacent facets avoids hairline seams.
            fill([p.a,q.a,q.b,p.b],color);
            ctx.strokeStyle=color;
            ctx.lineWidth=1.3;
            ctx.stroke();
        }
        ctx.restore();
        highlight(part,'a',back?'#4386db':'#85d5ffd0',.95);
        highlight(part,'b',back?'#2870da':'#001957',1.15);
    }

    function draw(s,e,inline,reveal) {
        if(!ctx || reveal<=0) {canvas.hidden=true;return;}
        const pad=inline ? 68 : 35;
        const x=Math.floor(Math.min(s.x,e.x)-pad);
        const y=Math.floor(Math.min(s.y-s.h/2,e.y-e.h/2)-15);
        const width=Math.ceil(Math.abs(e.x-s.x)+2*pad);
        const height=Math.ceil(Math.max(s.y+s.h/2,e.y+e.h/2)-y+30);
        const dpr=Math.min(2,devicePixelRatio || 1);
        // Reuse the small backing store across moving frames. Resizing the
        // bitmap for every subpixel of travel clears the context twice.
        const w=Math.ceil(width*dpr/64)*64,h=Math.ceil(height*dpr/64)*64;
        if (canvas.width<w || canvas.width>w+192) canvas.width=w;
        if (canvas.height<h || canvas.height>h+192) canvas.height=h;
        canvas.style.width=canvas.width/dpr+'px';
        canvas.style.height=canvas.height/dpr+'px';
        canvas.hidden=false;
        canvas.style.transform='translate3d('+x+'px,'+y+'px,0)';
        ctx.setTransform(dpr,0,0,dpr,-x*dpr,-y*dpr);
        ctx.clearRect(x,y,canvas.width/dpr,canvas.height/dpr);
        const strip=mesh(s,e,inline,reveal);
        ctx.lineJoin='round';
        ctx.save();
        ctx.shadowColor='rgba(1,18,65,.45)';
        ctx.shadowBlur=10*dpr;
        ctx.shadowOffsetY=8*dpr;
        fill(path(strip),'#001648');
        ctx.restore();
        const faces=[];
        let begin=0,back=false;
        for(let i=1;i<strip.length;i++){
            const flip=strip[i].x < strip[i-1].x;
            if(flip!==back) {
                faces.push([strip.slice(begin,i),back]);
                begin=i-1;
                back=flip;
            }
        }
        faces.push([strip.slice(begin),back]);
        if(!inline) faces.sort((a,b)=>Number(b[1])-Number(a[1]));
        for (const [face,rear] of faces) paintFace(face,rear && !inline);
        if (reveal===1) {
            // Feather the last few pixels inside the code edge. Its CSS face
            // supplies the final reflected light and bevel, even at high DPI.
            const seam=ctx.createLinearGradient(e.x+(inline ? 5 : -3),0,e.x,0);
            seam.addColorStop(0,'transparent');
            seam.addColorStop(1,'black');
            ctx.save();
            ctx.globalCompositeOperation='destination-out';
            ctx.fillStyle=seam;
            ctx.fillRect(e.x-(inline ? 18 : 3),e.y-e.h/2-2,inline ? 23 : 21,e.h+16);
            ctx.restore();
        }
    }

    function update(now) {
        frame=0;
        if(!current || document.hidden) return;
        const {from,to,panel,inline,duration,animation} = current;
        // Measure the projected vertical seams, not the axis-aligned bounding
        // boxes of tilted planes (which include their diagonal rise).
        const r=from.getBoundingClientRect(), end=to.getBoundingClientRect();
        const clip=inline ? {top:52,bottom:innerHeight} : list.getBoundingClientRect();
        const visible=Math.min(r.bottom,clip.bottom)-Math.max(r.top,clip.top);
        const panelTop=panel.getBoundingClientRect().top;
        // Sample the browser's actual panel playback clock, including missed
        // frames, instead of starting a second timer for the ribbon.
        const time=animation && animation.playState!=='finished' ?
            clamp(animation.currentTime/(closing?.duration || duration)) : 1;
        const phase=closing ? closing.from*(1-time) : current.swap ? 1 : time;
        current.phase=phase;
        // During a desktop opening the wider browsing plane initially spans
        // both seams. Give it a head start before the ribbon leaves the row.
        const lead=current.travel ? .13 : 0;
        const progress=smooth(clamp((phase-lead)/(.54-lead)));
        const spread=smooth(clamp((phase-.54)/.37));
        if (spread!==current.spread) {
            const inset=((1-spread)*100).toFixed(2)+'%';
            current.code.style.clipPath=spread===1 ? '' : !spread ? 'inset(50%)' :
                (inline ? 'inset(-4px 0 -12px '+inset+')' : 'inset(-4px '+inset+' -12px 0)');
            current.spread=spread;
        }
        shine=current.pulse ? (now-current.pulse)/260 : -1;
        if(shine>=1) {current.pulse=0;shine=-1;}
        if (!progress || visible<r.height*.65 || !r.height || !end.height || (!inline && end.left<=r.left) ||
            end.top>innerHeight || end.bottom<0 || end.top<panelTop-3) {
            canvas.hidden=true;
        } else {
            const h=Math.min(end.height, inline ? 60 : Math.max(r.height*2.6,72),130);
            // Draw in the workspace's coordinates. A page transition moves
            // the row, strip and code together without another projection.
            const origin=workspace.getBoundingClientRect();
            const s={x:r.left-origin.left,y:r.top-origin.top+r.height*.5,h:r.height};
            const e={x:end.left-origin.left,y:end.top-origin.top+h*.5,h:h-1};
            const geometry=[s.x,s.y,s.h,e.x,e.y,e.h,progress,shine,devicePixelRatio];
            if (canvas.hidden || geometry.some((n,i)=>n!==current.geometry?.[i])) {
                draw(s,e,inline,progress);
                current.geometry=geometry;
            }
        }
        if(closing && !phase) return finish();
        if(time<1 || closing || now<until || shine>=0) schedule();
    }
    function schedule() {
        if(!frame && current && !document.hidden) frame=requestAnimationFrame(update);
    }
    function refresh(ms=0) {
        if(!current) return;
        until=Math.max(until,performance.now()+ms);
        schedule();
    }
    const observer=new ResizeObserver(schedule);
    function finish(keepFrame = false) {
        cancelAnimationFrame(frame);
        frame=0;
        until=0;
        observer.disconnect();
        if (!keepFrame) canvas.hidden=true;
        if(current) {
            current.animation?.cancel();
            current.code.style.clipPath='';
        }
        current=null;
        const callback=closing?.done;
        closing=null;
        callback?.();
    }
    function attach(card,panel,inline,instant,swap=false) {
        finish();
        const duration=alpineScene.quiet || instant ? 0 : swap ? 165 : 400;
        const row=card.querySelector('.row-summary');
        const code=panel.querySelector('.code-surface');
        function edge(node) {
            let seam=node.querySelector('.seam');
            if(!seam) {
                seam=document.createElement('span');
                seam.className='seam';
                seam.setAttribute('aria-hidden','true');
                node.append(seam);
            }
            return seam;
        }
        current={row,panel,code,from:edge(row),to:edge(code),inline,swap,travel:!inline && !swap,duration,phase:0};
        if (duration) {
            const fold=inline ? 'translateY(-10px) scale(.97)' :
                'perspective(1000px) translate3d(-5%,0,-125px) rotateY(-18deg)';
            // A selection change keeps the existing surface and its connection
            // visible, even for clicks faster than a full opening.
            current.animation=panel.animate(swap ? [
                {opacity:.94, easing:'ease-out'},
                {opacity:1}
            ] : [
                {opacity:0, transform:fold},
                {opacity:0, transform:fold, offset:.17, easing:'cubic-bezier(.22,.66,.36,1)'},
                {opacity:1, transform:'none', offset:.54},
                {opacity:1, transform:'none'}
            ],{duration});
        }
        for(const el of [row, code, panel, list]) observer.observe(el);
        refresh(document.documentElement.classList.contains('arrival') ? 460 : 0);
    }
    function close(instant,done) {
        if(instant || alpineScene.quiet || !current || !current.phase) {finish();done();return;}
        closing={done, from:current.phase,duration:Math.max(75,195*current.phase)};
        const panel=current.panel;
        const start=getComputedStyle(panel);
        const initial={opacity:start.opacity,transform:start.transform};
        current.animation?.cancel();
        const exit=current.inline ? 'translateY(-10px) scale(.97)' :
            'perspective(1000px) translate3d(4%,0,-85px) rotateY(-10deg)';
        current.animation=panel.animate([initial,{...initial,offset:.28},{opacity:0,transform:exit}],
            {duration:closing.duration,fill:'forwards'});
        schedule();
    }
    function flash() {
        if(!current || alpineScene.quiet) return;
        current.pulse=performance.now();
        current.code.animate([{filter:'brightness(1)'},{filter:'brightness(1.34)'},{filter:'brightness(1)'}],
            {duration:310,delay:115});
        schedule();
    }
    document.addEventListener('scroll',schedule,{capture:true,passive:true});
    document.addEventListener('transitionrun',event=>{
        if(event.propertyName==='transform' && event.target.matches('#detailHost,.index-plane')) refresh(520);
    });
    window.addEventListener('resize',schedule);
    window.addEventListener('scenechange',()=>{
        if(alpineScene.quiet && current) {
            current.duration=0;
            current.animation?.finish();
            if(closing) return finish();
        }
        refresh(520);
    });
    document.fonts.ready.then(schedule);
    canvas.hidden=true;
    return {attach, close, finish, flash, refresh};
}
