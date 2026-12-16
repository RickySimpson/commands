'use strict';

// A small CPU-projected ruled surface. Only the space between the two DOM
// endpoints is rasterized. Both text runs stay selectable, accessible HTML.
const alpineRibbon = (() => {
    const canvas = document.getElementById('ribbon');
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
        const fold = inline ? 1 : smooth(clamp(Math.abs(dy)/(start.h*2.3)));
        const reach = inline ? Math.min(50, innerWidth*.102) : dx * (.34+fold*1.61);
        const depth = clamp(Math.abs(dy)*.48+45, 48, 156);
        const focal = 920;
        const count = Math.ceil(Math.min(196, 70+Math.hypot(dx,dy)*.38));
        const strip = [];
        for (let i=0; i<=count; i++) {
            const t = reveal*i/count, u = 1-t, f = smooth(t);
            const arch = Math.sin(Math.PI*t);
            const x = start.x + f*dx + 3*t*u*reach*(inline ? 1 : u-t);
            const y = start.y + (f + Math.sin(tau*t)*.027)*dy;
            const z = -depth*(1-f) + arch*depth*.27;
            const scale = focal/(focal-z);
            const twist = Math.sin(tau*t)*(.29+.24*fold);
            const half = lerp(start.h*(1+depth/focal),end.h,f)*.5;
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
        ctx.translate(0,1.8);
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
            const foldLight=Math.exp(-(((t-.119)*16)**2))+.93*Math.exp(-(((t-.849)*14)**2));
            const glow = sheen*62 + flash*115 + foldLight*112;
            const rgb = back ? [0,13+light*32,60+light*109] :
                [1+glow*.33,67-32*k+light*28*rim+glow,244-130*k+rim*61+glow*1.7];
            const color='rgb('+rgb.map(n=>Math.round(n)).join(',')+')';
            // Subpixel overlap between adjacent facets avoids hairline seams.
            fill([p.a,q.a,q.b,p.b],color);
            ctx.strokeStyle=color;
            ctx.lineWidth=1.3;
            ctx.stroke();
        }
        ctx.restore();
        highlight(part,'a',back?'#1b5ca7':'#80d4ffdb',1);
        highlight(part,'b',back?'#1263ee':'#001957',1.4);
    }

    function draw(s,e,inline,reveal) {
        if(!ctx || reveal<=0) {canvas.hidden=true;return;}
        const pad=inline ? 68 : 35;
        const x=Math.floor(Math.min(s.x,e.x)-pad);
        const y=Math.floor(Math.min(s.y-s.h/2,e.y-e.h/2)-15);
        const width=Math.ceil(Math.abs(e.x-s.x)+2*pad);
        const height=Math.ceil(Math.max(s.y+s.h/2,e.y+e.h/2)-y+30);
        const dpr=Math.min(2,devicePixelRatio || 1);
        const w=Math.ceil(width*dpr),h=Math.ceil(height*dpr);
        if(canvas.width!==w || canvas.height!==h) {
            canvas.width=w;canvas.height=h;
            canvas.style.width=width+'px';canvas.style.height=height+'px';
        }
        canvas.hidden=false;
        canvas.style.transform='translate3d('+x+'px,'+y+'px,0)';
        ctx.setTransform(dpr,0,0,dpr,-x*dpr,-y*dpr);
        ctx.clearRect(x,y,width+1,height+1);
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
    }

    function update(now) {
        frame=0;
        if(!current || document.hidden) return;
        const {from,to,panel,inline,began,duration} = current;
        // Measure the projected vertical seams, not the axis-aligned bounding
        // boxes of tilted planes (which include their diagonal rise).
        const r=from.getBoundingClientRect(), end=to.getBoundingClientRect();
        const clip=inline ? {top:52,bottom:innerHeight} : list.getBoundingClientRect();
        const visible=Math.min(r.bottom,clip.bottom)-Math.max(r.top,clip.top);
        const time=duration ? clamp((now-began)/duration) : 1;
        // Traverse the same timeline backwards on close, even if interrupted mid-fold.
        const phase=closing ? closing.from*(1-clamp((now-closing.start)/closing.duration)) : time;
        current.phase=phase;
        // During a desktop opening the wider browsing plane initially spans
        // both seams. Give it a head start before the ribbon leaves the row.
        const lead=current.travel ? .13 : 0;
        const progress=smooth(clamp((phase-lead)/(.57-lead)));
        const spread=smooth(clamp((phase-.56)/.37));
        const inset=((1-spread)*100).toFixed(2)+'%';
        // Sweep the actual selectable code across the glass from the joining edge.
        current.code.style.clipPath=spread===1 ? '' :
            (inline ? 'inset(-20px -8px -32px '+inset+')' : 'inset(-20px '+inset+' -32px -8px)');
        shine=current.pulse ? (now-current.pulse)/260 : -1;
        if(shine>=1) {current.pulse=0;shine=-1;}
        if (visible<r.height*.65 || !r.height || !end.height || (!inline && end.left<=r.left) ||
            end.top>innerHeight || end.bottom<0 || end.top<panel.getBoundingClientRect().top-3) {
            canvas.hidden=true;
        } else {
            const h=Math.min(end.height, inline ? 60 : Math.max(r.height*2.6,72),130);
            const s={x:r.left,y:r.top+r.height*.5,h:r.height};
            const e={x:end.left,y:end.top+h*.5,h:h-1};
            draw(s,e,inline,progress);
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
    function finish() {
        cancelAnimationFrame(frame);
        frame=0;
        observer.disconnect();
        canvas.hidden=true;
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
        const duration=alpineScene.quiet || instant ? 0 : swap ? 190 : 420;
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
        current={row,panel,code,from:edge(row),to:edge(code),inline,travel:!inline && !swap,duration,began:performance.now(),phase:0};
        if (duration) {
            const fold=inline ? 'translateY(-10px) scale(.97)' :
                'perspective(1000px) translate3d(-5%,0,-125px) rotateY(-18deg)';
            current.animation=panel.animate([
                {opacity:0, transform:fold},
                {opacity:0, transform:fold, offset:swap ? .02 : .22},
                {opacity:1, transform:inline?'none':'perspective(1000px) translateZ(17px) rotateY(-4deg)',offset:.72},
                {opacity:1, transform:'none'}
            ],{duration,easing:'cubic-bezier(.32,.1,.44,.98)'});
        }
        for(const el of [row, code, panel, list]) observer.observe(el);
        refresh(530);
    }
    function close(instant,done) {
        if(instant || alpineScene.quiet || !current || !current.phase) {finish();done();return;}
        closing={done, from:current.phase,start:performance.now(),duration:190};
        const panel=current.panel;
        const start=getComputedStyle(panel);
        const initial={opacity:start.opacity,transform:start.transform};
        current.animation?.cancel();
        const exit=current.inline ? 'translateY(-10px) scale(.97)' :
            'perspective(1000px) translate3d(4%,0,-85px) rotateY(-10deg)';
        current.animation=panel.animate([initial,{opacity:0,transform:exit}],
            {duration:closing.duration,fill:'forwards',easing:'ease-out'});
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
})();
