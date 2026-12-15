'use strict';
// ===================== 世界模擬（房主／單人）＋連線 =====================
Object.assign(Game.prototype, {
  // ---------- 送訊息 ----------
  send(m) {
    if (this.mode === 'client') { this.net && this.net.send(m); return; }
    if (this.mode === 'host' && (m.t === 'fx' || m.t === 'chat')) this.broadcast(m);
  },
  broadcast(m, except) {
    if (this.mode !== 'host' || !this.net) return;
    if (except) { for (const id of this.net.ids()) if (id !== except) this.net.to(id, m); }
    else this.net.all(m);
  },
  req(m) { if (this.isHost) this.handleReq(this.me.id, m); else this.send(m); },

  // ---------- 房主處理請求 ----------
  handleReq(pid, m) {
    const p = this.players.get(pid);
    switch (m.t) {
      case 'blk': {
        const w = this.getWorld(m.d);
        const old = w.get(m.x, m.y, m.z);
        w.set(m.x, m.y, m.z, m.id, m.m);
        this.broadcast({ t: 'blk', d: m.d, x: m.x, y: m.y, z: m.z, id: m.id, m: m.m }, pid);
        if (m.drops) for (const s of m.drops) if (s && IT[s.id]) this.spawnItem(s, m.d, m.x + 0.5, m.y + 0.3, m.z + 0.5, (Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2);
        if (old === BL.obsidian && m.id === 0) this.checkPortalBreak(m.x, m.y, m.z, m.d);
        break;
      }
      case 'hitm': { const mob = this.mobs.get(m.id); if (mob && !mob.dead) this.damageMob(mob, m.dmg, pid, m.kb, m.cause); break; }
      case 'hitp': {
        if (this.meta.pvp === false) break;
        const target = this.players.get(m.id); if (!target) break;
        this.hurtPlayerId(m.id, m.dmg, m.cause, p ? p.name : m.from, m.kb);
        break;
      }
      case 'proj': {
        const pos = new THREE.Vector3(...m.p), vel = new THREE.Vector3(...m.v);
        const pr = new Proj(m.kind, m.d, pos, vel, pid);
        if (m.dmg) pr.dmg = m.dmg;
        if (m.kind === 'eye') this.initEye(pr);
        this.addProj(pr);
        break;
      }
      case 'drop': this.spawnItem(m.s, m.d, m.p[0], m.p[1], m.p[2], m.v[0], m.v[1], m.v[2], 1.5); break;
      case 'pick': {
        const it = this.items.get(m.id);
        if (!it) break;
        this.removeItem(it.id);
        if (pid === this.me.id) { const left = this.me.add(it.stack); if (left) this.spawnItem(Object.assign({}, it.stack, { n: left }), it.dim, it.pos.x, it.pos.y, it.pos.z, 0, 0, 0, 2); SFX.play('pickup'); }
        else this.net.to(pid, { t: 'give', s: it.stack });
        break;
      }
      case 'ignite': {
        const w = this.getWorld(m.d);
        if (w.get(m.x, m.y, m.z) === BL.tnt) { this.hostSet(m.d, m.x, m.y, m.z, 0, 0); this.primeTNT(m.d, m.x + 0.5, m.y, m.z + 0.5, 4); }
        break;
      }
      case 'fire': {
        const w = this.getWorld(m.d);
        if (this.tryLightPortal(w, m.x, m.y, m.z)) { this.broadcastFx({ k: 'snd', s: 'portal', p: [m.x, m.y, m.z] }); break; }
        if (w.get(m.x, m.y - 1, m.z) === BL.tnt) { this.hostSet(m.d, m.x, m.y - 1, m.z, 0, 0); this.primeTNT(m.d, m.x + 0.5, m.y - 1, m.z + 0.5, 4); break; }
        if (w.get(m.x, m.y, m.z) === 0 && BINFO[w.get(m.x, m.y - 1, m.z)].solid) { this.hostSet(m.d, m.x, m.y, m.z, BL.fire, 0); this.fires = this.fires || []; this.fires.push({ d: m.d, x: m.x, y: m.y, z: m.z, t: w.get(m.x, m.y - 1, m.z) === BL.netherrack ? 1e9 : 8 }); }
        break;
      }
      case 'checkend': this.checkEndPortal(this.getWorld('ow'), m.x, m.y, m.z); break;
      case 'sleep': if (p) p.sleeping = 3; break;
      case 'open': { const k = m.d + ':' + m.x + ',' + m.y + ',' + m.z; this.subs = this.subs || {}; (this.subs[k] = this.subs[k] || new Set()).add(pid); const w = this.getWorld(m.d); this.net.to(pid, { t: 'tile', d: m.d, x: m.x, y: m.y, z: m.z, data: w.tiles.get(w.idx(m.x, m.y, m.z)) || null }); break; }
      case 'close': { const k = m.d + ':' + m.x + ',' + m.y + ',' + m.z; if (this.subs && this.subs[k]) this.subs[k].delete(pid); break; }
      case 'tileset': {
        const w = this.getWorld(m.d), i = w.idx(m.x, m.y, m.z);
        if (m.data) w.tiles.set(i, m.data); else w.tiles.delete(i);
        this.pushTile(m.d, m.x, m.y, m.z, pid);
        if (UI.screen && UI.tilePos && UI.tilePos.dim === m.d && UI.tilePos.x === m.x && UI.tilePos.y === m.y && UI.tilePos.z === m.z) UI.render();
        break;
      }
      case 'travel': {
        const to = m.to, w = this.getWorld(to);
        let pos;
        if (to === 'end') { this.ensureDragon(); pos = w.info.spawn.slice(); }
        else if (m.from === 'end') pos = null;
        else { const target = this.portalTarget(m.from, to, m.x, m.y, m.z); pos = [target[0] + 0.5, target[1], target[2] + 0.5]; }
        if (p) { p.dim = to; if (pos) { p.pos.set(...pos); p.netPos.set(...pos); } }
        this.net.to(pid, { t: 'travelTo', to, pos, ch: Array.from(w.exportChanges()), tiles: [...w.tiles], info: this.info });
        break;
      }
      case 'dimreq': { const w = this.getWorld(m.d); if (m.d === 'end') this.ensureDragon(); this.net.to(pid, { t: 'dimdata', d: m.d, ch: Array.from(w.exportChanges()), tiles: [...w.tiles], info: this.info }); break; }
      case 'pdata': if (p) { this.pdata[p.name] = m.data; } break;
    }
  },
  hostSet(dim, x, y, z, id, m) {
    const w = this.getWorld(dim);
    const old = w.get(x, y, z);
    w.set(x, y, z, id, m || 0);
    this.broadcast({ t: 'blk', d: dim, x, y, z, id, m: m || 0 });
    if (old === BL.obsidian && id === 0) this.checkPortalBreak(x, y, z, dim);
  },
  broadcastFx(fx) { this.doFx(fx); this.broadcast(Object.assign({ t: 'fx' }, fx)); },
  doFx(fx) {
    const P = this.particles, me = this.me;
    const inDim = !fx.d || fx.d === this.world.dim;
    switch (fx.k) {
      case 'tr': if (inDim) { this.addTracer(new THREE.Vector3(...fx.a), new THREE.Vector3(...fx.b)); sfxAt(fx.s, new THREE.Vector3(...fx.a), me.pos, 64); } break;
      case 'boom': if (inDim) { const [x, y, z] = fx.p; for (let i = 0; i < 40; i++) P.add(x + (Math.random() - 0.5) * fx.r, y + (Math.random() - 0.5) * fx.r, z + (Math.random() - 0.5) * fx.r, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.9, 0.9, 0.9, 0.9, -1); P.burst(x, y, z, [1, 0.6, 0.2], 25, 8, 0.4, 0); sfxAt(fx.s || 'boom', new THREE.Vector3(x, y, z), me.pos, 80); const d = Math.hypot(x - me.pos.x, y - me.pos.y, z - me.pos.z); if (d < 20) this.shake = Math.max(this.shake, (1 - d / 20) * 0.8); } break;
      case 'snd': if (inDim) sfxAt(fx.s, new THREE.Vector3(...fx.p), me.pos, 40); break;
      case 'part': if (inDim) P.burst(fx.p[0], fx.p[1], fx.p[2], fx.c, fx.n || 10, fx.v || 3, 0.6); break;
      case 'blkfx': if (inDim) this.blockFx(fx.id, fx.p[0], fx.p[1], fx.p[2]); break;
    }
  },

  // ---------- 掉落物 ----------
  spawnItem(stack, dim, x, y, z, vx, vy, vz, delay) {
    if (!stack || !IT[stack.id] || stack.n <= 0) return;
    const it = new ItemEnt(Object.assign({}, stack), dim, x, y, z, vx, vy, vz);
    if (delay) it.pickDelay = delay;
    this.items.set(it.id, it);
    this.broadcast({ t: 'is', id: it.id, s: it.stack, d: dim, p: [x, y, z], v: [vx, vy, vz], dl: it.pickDelay });
    return it;
  },
  removeItem(id) {
    const it = this.items.get(id); if (!it) return;
    if (it.mesh) this.entGroup.remove(it.mesh);
    this.items.delete(id);
    this.broadcast({ t: 'ir', id });
  },
  updateItemsLocal(dt) {
    const me = this.me;
    this._mergeT = (this._mergeT || 0) + dt;
    const doMerge = this.isHost && this._mergeT > 1;
    if (doMerge) this._mergeT = 0;
    for (const [id, it] of this.items) {
      it.age += dt; it.pickDelay -= dt;
      const w = this.worlds[it.dim];
      if (!w) continue;
      if (it.dim === this.world.dim || this.isHost) {
        if (!it.onGround || it.vel.lengthSq() > 0.01) {
          it.vel.y -= 18 * dt; it.vel.x *= Math.pow(0.1, dt); it.vel.z *= Math.pow(0.1, dt);
          if (w.get(it.pos.x, it.pos.y + 0.1, it.pos.z) === B_WATER) { it.vel.y = Math.max(it.vel.y, 1); }
          moveEntity(w, it, dt);
          if (it.onGround) { it.vel.x *= 0.6; it.vel.z *= 0.6; }
        }
        if (it.pos.y < -20) { if (this.isHost) this.removeItem(id); continue; }
      }
      if (this.isHost && (it.age > 300 || (w.get(it.pos.x, it.pos.y + 0.1, it.pos.z) === B_LAVA))) { this.removeItem(id); continue; }
      if (doMerge && !IT[it.stack.id].dur) {
        for (const [id2, o] of this.items) if (id2 !== id && o.dim === it.dim && o.stack.id === it.stack.id && o.pos.distanceToSquared(it.pos) < 1 && it.stack.n + o.stack.n <= maxStack(it.stack.id)) { it.stack.n += o.stack.n; this.removeItem(id2); this.broadcast({ t: 'is', id: it.id, s: it.stack, d: it.dim, p: [it.pos.x, it.pos.y, it.pos.z], v: [0, 0, 0], dl: 0 }); break; }
      }
      // 撿起來
      if (it.dim === this.world.dim && me.alive && !me.spectator && it.pickDelay <= 0 && !it.pending) {
        const dx = it.pos.x - me.pos.x, dy = it.pos.y - (me.pos.y + 0.6), dz = it.pos.z - me.pos.z;
        if (dx * dx + dz * dz < 2.2 && Math.abs(dy) < 1.6) {
          if (!this.canFit(it.stack)) continue;
          if (this.isHost) this.handleReq(me.id, { t: 'pick', id });
          else { it.pending = 1.5; this.send({ t: 'pick', id }); }
        }
      }
      if (it.pending) { it.pending -= dt; if (it.pending <= 0) it.pending = 0; }
    }
  },
  canFit(st) { const p = this.me; for (const s of p.inv) { if (!s) return true; if (s.id === st.id && !IT[st.id].dur && s.n < maxStack(st.id)) return true; } return false; },

  // ---------- 生物 ----------
  spawnMob(type, dim, x, y, z) {
    const m = new Mob(type, dim, x, y, z);
    this.mobs.set(m.id, m);
    return m;
  },
  removeMob(m) { this.removeModel(m); this.mobs.delete(m.id); },
  nearestPlayer(m, range, needSight) {
    let best = null, bd = range * range;
    for (const [, p] of this.players) {
      if (p.dim !== m.dim || !p.alive || p.spectator || (p === this.me ? this.creative : p.creative)) continue;
      const d = p.pos.distanceToSquared(m.pos);
      if (d < bd) {
        if (needSight) { const w = this.worlds[m.dim]; if (!w.lineClear(new THREE.Vector3(m.pos.x, m.pos.y + m.eye, m.pos.z), p.eyePos())) continue; }
        bd = d; best = p;
      }
    }
    return best;
  },
  hurtPlayerId(pid, dmg, cause, from, kb) {
    if (pid === this.me.id) { this.hurtLocal(dmg, cause, from, kb); return; }
    const p = this.players.get(pid);
    if (p) p.hurtFlash = 0.3;
    if (this.net) this.net.to(pid, { t: 'hurt', dmg, cause, from, kb });
  },
  damageMob(m, dmg, pid, kb, cause) {
    if (m.dead) return;
    if (m.type === 'crystal') { this.killCrystal(m); return; }
    if (m.type === 'dragon') { if (m.state === 'dying') return; }
    if (cause === 'melee' && m.hurtT > 0.2) return;
    if (m.type === 'enderman') {
      m.angry = 30; m.target = this.players.get(pid) || m.target;
      if ((cause === 'gun' || cause === 'arrow') && Math.random() < 0.3) this.endermanTeleport(m);
    }
    if (m.type === 'dragon' && cause !== 'head') dmg *= 0.75;
    m.hp -= dmg; m.hurtT = 0.35;
    if (kb && m.type !== 'dragon') { m.vel.x += kb[0] * 7; m.vel.z += kb[1] * 7; if (m.onGround) m.vel.y = 5; }
    if (m.D.ai === 'passive') m.flee = 5;
    if (m.D.hostile && pid) { const pl = this.players.get(pid); if (pl && m.type !== 'enderman') m.target = pl; }
    this.broadcastFx({ k: 'snd', s: m.D.snd === 'fuse' ? 'mobhurt' : (m.D.snd || 'mobhurt'), p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim });
    if (m.hp <= 0) this.killMob(m, pid);
  },
  killMob(m, pid) {
    if (m.type === 'dragon') { m.state = 'dying'; m.deathT = 0; m.hp = 0; return; }
    m.dead = 0.8; m.hp = 0;
    const killer = this.players.get(pid);
    for (const [id, a, b, ch] of m.D.drops || []) {
      if (ch && Math.random() > ch) continue;
      const n = a + Math.floor(Math.random() * (b - a + 1));
      if (n > 0) this.spawnItem(newStack(this.gunMode && IT[id].noGun ? 'gunpowder' : id, n), m.dim, m.pos.x, m.pos.y + 0.5, m.pos.z, (Math.random() - 0.5) * 2, 3, (Math.random() - 0.5) * 2);
    }
    if (this.gunMode && m.D.hostile && killer && Math.random() < 0.035) this.spawnItem(newStack(Math.random() < 0.5 ? 'barrett_template' : 'rpg_template'), m.dim, m.pos.x, m.pos.y + 0.5, m.pos.z, 0, 4, 0);
    if (m.type === 'sheep' || m.type === 'cow' || m.type === 'pig' || m.type === 'chicken') { if (m.fireT > 0) { /* 烤熟 */ } }
  },
  endermanTeleport(m) {
    const w = this.worlds[m.dim];
    for (let k = 0; k < 16; k++) {
      const x = m.pos.x + (Math.random() - 0.5) * 24, z = m.pos.z + (Math.random() - 0.5) * 24;
      const y = w.groundBelow(x, Math.min(w.SY - 4, m.pos.y + 8), z);
      if (y < 1 || w.get(x, y - 1, z) === B_WATER || w.get(x, y - 1, z) === B_LAVA) continue;
      if (boxHits(w, x, y, z, m.hw, m.h)) continue;
      this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + 1.4, m.pos.z], c: [0.7, 0.2, 0.9], n: 20, d: m.dim });
      m.pos.set(x, y, z); m.vel.set(0, 0, 0);
      this.broadcastFx({ k: 'snd', s: 'pearl', p: [x, y, z], d: m.dim });
      return true;
    }
    return false;
  },
  steer(m, tx, tz, speed, dt) {
    const w = this.worlds[m.dim];
    const dx = tx - m.pos.x, dz = tz - m.pos.z, d = Math.hypot(dx, dz);
    let vx = 0, vz = 0;
    if (d > 0.3) {
      vx = dx / d * speed; vz = dz / d * speed;
      // 不要走進岩漿或懸崖
      const ax = m.pos.x + dx / d * 0.8, az = m.pos.z + dz / d * 0.8;
      const below = w.get(ax, m.pos.y - 0.5, az), below2 = w.get(ax, m.pos.y - 1.5, az), below3 = w.get(ax, m.pos.y - 2.5, az);
      if (!m.D.fly && m.onGround && (below === B_LAVA || (!BINFO[below].solid && !BINFO[below2].solid && !BINFO[below3].solid && m.D.ai === 'passive'))) { vx = vz = 0; m.wander = null; }
      m.yaw = Math.atan2(-dx, -dz);
    }
    const k = m.onGround ? 10 : 2;
    m.vel.x += (vx - m.vel.x) * Math.min(1, k * dt); m.vel.z += (vz - m.vel.z) * Math.min(1, k * dt);
    if (m.blockedH && (m.onGround || m.inWater) && d > 0.5) { if (m.D.climb) m.vel.y = 3.5; else if (m.onGround) m.vel.y = 8.6; }
    if (m.D.climb && m.blockedH) m.vel.y = Math.max(m.vel.y, 3);
  },
  updateMob(m, dt) {
    const w = this.worlds[m.dim];
    if (m.dead > 0) { m.dead -= dt; m.vel.x *= 0.8; m.vel.z *= 0.8; if (m.dead <= 0) { this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + 0.6, m.pos.z], c: [0.9, 0.9, 0.9], n: 14, d: m.dim }); this.removeMob(m); } return; }
    if (m.type === 'dragon') { this.updateDragon(m, dt); return; }
    if (m.type === 'crystal') { m.vel.set(0, 0, 0); return; }
    if (m.D.gta) { this.updateCitizen(m, dt); return; }
    m.age += dt; m.hurtT -= dt; m.cool -= dt; m.flee -= dt; m.angry -= dt;
    liquidAt(w, m);
    const D = m.D, diff = DIFF_MUL[this.diff];
    let speed = D.speed;
    const di = this.dayInfo();
    // 目標
    if (D.hostile === 1 || (D.hostile === 2 && (di.night || w.dim !== 'ow' || w.sky(m.pos.x, m.pos.y + 1, m.pos.z) < 0.5 || m.angry > 0))) {
      if (!m.target || !m.target.alive || m.target.dim !== m.dim || m.target.pos.distanceTo(m.pos) > 32 || m.target.spectator || (m.target === this.me && this.creative)) m.target = this.nearestPlayer(m, D.ai === 'blaze' ? 28 : 18, true);
    } else if (D.hostile === 3) {
      if (m.angry <= 0) m.target = null;
      // 被盯著看就生氣
      if (m.angry <= 0 && !(this._ecd > 0)) for (const [, p] of this.players) {
        if (p.dim !== m.dim || !p.alive || p.spectator) continue;
        const eye = p.eyePos(), head = new THREE.Vector3(m.pos.x, m.pos.y + 2.6, m.pos.z);
        const to = head.clone().sub(eye), dist = to.length();
        if (dist > 40) continue;
        if (to.normalize().dot(p.look()) > 0.985 && w.lineClear(eye, head)) { m.angry = 30; m.target = p; m.cool = 0.6; this.broadcastFx({ k: 'snd', s: 'enderman', p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim }); break; }
      }
    } else m.target = null;
    const T = m.target;
    // 行為
    if (D.ai === 'passive') {
      if (m.flee > 0) { if (!m.wander || Math.random() < 0.05) m.wander = [m.pos.x + (Math.random() - 0.5) * 16, m.pos.z + (Math.random() - 0.5) * 16]; speed *= 1.9; }
      else if (!m.wander || Math.random() < 0.004) m.wander = Math.random() < 0.5 ? [m.pos.x + (Math.random() - 0.5) * 12, m.pos.z + (Math.random() - 0.5) * 12] : [m.pos.x, m.pos.z];
      this.steer(m, m.wander[0], m.wander[1], speed, dt);
      if (m.wander && Math.hypot(m.wander[0] - m.pos.x, m.wander[1] - m.pos.z) < 0.6) m.wander = [m.pos.x, m.pos.z];
      if (Math.random() < 0.002) this.broadcastFx({ k: 'snd', s: D.snd, p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim });
    } else if (T) {
      const dist = Math.hypot(T.pos.x - m.pos.x, T.pos.z - m.pos.z), dy = T.pos.y - m.pos.y;
      m.pitch = -Math.atan2(dy + 1, dist) * 0.5;
      if (D.ai === 'melee' || D.ai === 'enderman') {
        if (D.ai === 'enderman' && dist > 12 && m.cool <= 0 && Math.random() < 0.02) { this.endermanTeleport(m); m.cool = 2; }
        this.steer(m, T.pos.x, T.pos.z, speed * (D.ai === 'enderman' ? 1 : 1), dt);
        if (dist < (m.type === 'spider' ? 1.6 : 1.3) && Math.abs(dy) < 1.8 && m.cool <= 0) {
          m.cool = 1; m.swing = 1;
          const kb = [(T.pos.x - m.pos.x) / Math.max(dist, 0.1) * 0.6, (T.pos.z - m.pos.z) / Math.max(dist, 0.1) * 0.6];
          this.hurtPlayerId(T.id, D.dmg * diff, 'mob', D.zh, kb);
        }
        if (Math.random() < 0.003 && D.snd) this.broadcastFx({ k: 'snd', s: D.snd, p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim });
      } else if (D.ai === 'ranged') {
        if (dist > 9) this.steer(m, T.pos.x, T.pos.z, speed, dt);
        else if (dist < 5) this.steer(m, m.pos.x - (T.pos.x - m.pos.x), m.pos.z - (T.pos.z - m.pos.z), speed, dt);
        else { this.steer(m, m.pos.x, m.pos.z, 0, dt); m.yaw = Math.atan2(-(T.pos.x - m.pos.x), -(T.pos.z - m.pos.z)); }
        if (m.cool <= 0 && dist < 16) {
          m.cool = 2 + Math.random();
          const o = new THREE.Vector3(m.pos.x, m.pos.y + 1.5, m.pos.z), tgt = T.eyePos().add(new THREE.Vector3(0, -0.3 + dist * 0.035, 0));
          const v = tgt.sub(o).normalize().multiplyScalar(22);
          v.x += (Math.random() - 0.5) * (this.diff === 'hard' ? 0.6 : 1.6); v.z += (Math.random() - 0.5) * (this.diff === 'hard' ? 0.6 : 1.6);
          const pr = new Proj('arrow', m.dim, o.addScaledVector(v.clone().normalize(), 0.6), v, m.id); pr.dmg = 3 * diff; pr.ownerName = '骷髏';
          this.addProj(pr);
          this.broadcastFx({ k: 'snd', s: 'bow', p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim });
        }
      } else if (D.ai === 'creeper') {
        if (dist < 2.8 && Math.abs(dy) < 2.5) { if (m.fuse <= 0) this.broadcastFx({ k: 'snd', s: 'fuse', p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim }); m.fuse += dt; this.steer(m, m.pos.x, m.pos.z, 0, dt); }
        else { m.fuse = Math.max(0, m.fuse - dt); this.steer(m, T.pos.x, T.pos.z, speed, dt); }
        if (m.fuse >= 1.5) { this.explode(m.dim, m.center(), 3, m.id, true, 'creeper'); m.dead = 0.01; this.removeMob(m); return; }
      } else if (D.ai === 'blaze') {
        const ty = T.pos.y + 3 + Math.sin(this.t + m.age) * 0.8;
        if (dist > 8) this.steer(m, T.pos.x, T.pos.z, speed, dt); else this.steer(m, m.pos.x, m.pos.z, 0, dt);
        m.yaw = Math.atan2(-(T.pos.x - m.pos.x), -(T.pos.z - m.pos.z));
        m.vel.y += ((ty - m.pos.y) * 1.5 - m.vel.y) * Math.min(1, 3 * dt);
        if (m.cool <= 0 && dist < 22) {
          m.burst = (m.burst || 0) + 1;
          m.cool = m.burst % 3 === 0 ? 5.5 : 0.7;
          const o = new THREE.Vector3(m.pos.x, m.pos.y + 1.4, m.pos.z), v = T.center().sub(o).normalize().multiplyScalar(10);
          v.x += (Math.random() - 0.5) * 2.4; v.y += (Math.random() - 0.5) * 2.4; v.z += (Math.random() - 0.5) * 2.4;
          const pr = new Proj('fireball', m.dim, o.addScaledVector(v.clone().normalize(), 0.7), v, m.id); pr.dmg = 3 * diff; pr.ownerName = '烈焰使者';
          this.addProj(pr); this.broadcastFx({ k: 'snd', s: 'fire', p: [m.pos.x, m.pos.y, m.pos.z], d: m.dim });
        }
      }
    } else {
      // 閒晃
      if (!m.wander || Math.random() < 0.004) m.wander = Math.random() < 0.6 ? [m.pos.x + (Math.random() - 0.5) * 14, m.pos.z + (Math.random() - 0.5) * 14] : [m.pos.x, m.pos.z];
      this.steer(m, m.wander[0], m.wander[1], speed * 0.5, dt);
      if (D.ai === 'blaze') m.vel.y += ((m.home || m.pos.y) - m.pos.y - m.vel.y) * Math.min(1, dt);
      m.fuse = Math.max(0, m.fuse - dt);
      if (D.ai === 'enderman' && Math.random() < 0.0015) this.endermanTeleport(m);
    }
    if (m.swing > 0) m.swing -= dt * 3;
    // 物理
    if (D.fly) { m.vel.y *= Math.pow(0.6, dt); }
    else if (m.inWater || m.inLava) { m.vel.y = Math.min(m.vel.y + 14 * dt, 2.5); }
    else { m.vel.y -= GRAV * dt * (D.slowFall && m.vel.y < 0 ? 0.25 : 1); if (D.slowFall && m.vel.y < -3) m.vel.y = -3; }
    const wasG = m.onGround, vy = m.vel.y;
    moveEntity(w, m, dt);
    if (!D.fly && m.onGround && !wasG && vy < -14 && !m.inWater) { const fall = vy * vy / (2 * GRAV); if (fall > 3.5) this.damageMob(m, Math.floor(fall - 3), null, null, 'fall'); }
    m.pos.x = clamp(m.pos.x, 0.5, w.SX - 0.5); m.pos.z = clamp(m.pos.z, 0.5, w.SZ - 0.5);
    // 太陽、岩漿、火
    if (D.burn && w.dim === 'ow' && di.light > 0.6 && !m.inWater && w.sky(m.pos.x, m.pos.y + 1.6, m.pos.z) >= 1) m.fireT = Math.max(m.fireT, 2);
    if (m.inLava && !D.fireImmune) m.fireT = 8;
    if (m.inWater) m.fireT = 0;
    if (m.fireT > 0 && !D.fireImmune) { const b = Math.floor(m.fireT); m.fireT -= dt; if (Math.floor(m.fireT) !== b) this.damageMob(m, m.inLava ? 4 : 1, null, null, 'fire'); if (Math.random() < 0.3) this.broadcastFx({ k: 'part', p: [m.pos.x, m.pos.y + m.h * 0.6, m.pos.z], c: [1, 0.5, 0.1], n: 1, v: 1, d: m.dim }); }
    if (m.pos.y < -10) this.removeMob(m);
  },
  // ---------- 生怪 ----------
  spawnTick(dt) {
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    this.spawnT = 0.6;
    const dims = {};
    for (const [, p] of this.players) if (p.alive) (dims[p.dim] = dims[p.dim] || []).push(p);
    const cap = { easy: 10, normal: 16, hard: 22 }[this.diff];
    const di = this.dayInfo();
    for (const dim in dims) {
      const w = this.worlds[dim]; if (!w) continue;
      const ps = dims[dim];
      if (dim === 'gta') { this.gtaSpawnTick(w, ps); continue; }
      let hostile = 0, passive = 0;
      for (const [, m] of this.mobs) if (m.dim === dim) { if (m.D.hostile) hostile++; else if (m.D.ai === 'passive') passive++; }
      // 太遠的怪物消失
      for (const [, m] of this.mobs) if (m.dim === dim && m.D.hostile && !m.D.boss) { let near = false; for (const p of ps) if (p.pos.distanceToSquared(m.pos) < 80 * 80) { near = true; break; } if (!near) this.removeMob(m); }
      const P = ps[Math.floor(Math.random() * ps.length)];
      const a = Math.random() * TAU, r = 20 + Math.random() * 24;
      const x = Math.floor(P.pos.x + Math.cos(a) * r), z = Math.floor(P.pos.z + Math.sin(a) * r);
      if (x < 2 || z < 2 || x >= w.SX - 2 || z >= w.SZ - 2) continue;
      if (dim === 'ow') {
        if (hostile < cap) {
          let y = -1, surface = false;
          if (di.night && Math.random() < 0.6) { y = w.topY(x, z); surface = true; }
          else {
            const top = w.topY(x, z);
            for (let k = 0; k < 6; k++) { const yy = 4 + Math.floor(Math.random() * Math.max(1, top - 8)); if (w.get(x, yy, z) === 0 && w.get(x, yy + 1, z) === 0 && BINFO[w.get(x, yy - 1, z)].solid && w.get(x, yy - 1, z) !== B_LAVA) { y = yy; break; } }
          }
          if (y > 0 && w.get(x, y, z) === 0 && w.get(x, y + 1, z) === 0 && BINFO[w.get(x, y - 1, z)].solid && !BINFO[w.get(x, y - 1, z)].liquid) {
            const lit = this.blockLight(w, x, y, z) > 0.35;
            const dark = surface ? di.night : w.sky(x, y, z) < 0.3;
            if (!lit && dark && w.get(x, y - 1, z) !== BL.oak_leaves && w.get(x, y - 1, z) !== BL.birch_leaves) {
              const roll = Math.random() * 104;
              const type = roll < 30 ? 'zombie' : roll < 55 ? 'skeleton' : roll < 80 ? 'creeper' : roll < 100 ? 'spider' : (surface ? 'enderman' : 'zombie');
              const n = type === 'enderman' ? 1 : 1 + Math.floor(Math.random() * 2);
              for (let k = 0; k < n; k++) this.spawnMob(type, dim, x + 0.5 + k * 0.6, y, z + 0.5);
            }
          }
        }
        if (passive < 28 && !di.night && Math.random() < 0.1) {
          const y = w.topY(x, z);
          if (w.get(x, y - 1, z) === BL.grass && w.get(x, y, z) === 0 && r > 28) this.spawnMob(['pig', 'cow', 'sheep', 'chicken'][Math.floor(Math.random() * 4)], dim, x + 0.5, y, z + 0.5);
        }
      } else if (dim === 'nether') {
        const F = w.info.fortress;
        let blazes = 0; for (const [, m] of this.mobs) if (m.dim === dim && m.type === 'blaze') blazes++;
        if (F && blazes < 3 && Math.random() < 0.35) {
          const room = F.rooms[Math.floor(Math.random() * F.rooms.length)];
          if (ps.some(p => Math.hypot(p.pos.x - room[0], p.pos.z - room[2]) < 60 && Math.hypot(p.pos.x - room[0], p.pos.z - room[2]) > 6)) {
            const b = this.spawnMob('blaze', dim, room[0] + (Math.random() - 0.5) * 4, room[1] + 1, room[2] + (Math.random() - 0.5) * 4); b.home = room[1] + 2;
          }
        }
        if (hostile < 8 && Math.random() < 0.15) {
          const y = w.groundBelow(x, 60, z);
          if (y > 22 && w.get(x, y, z) === 0 && w.get(x, y + 1, z) === 0 && w.get(x, y + 2, z) === 0) this.spawnMob(Math.random() < 0.3 ? 'enderman' : 'zombie', dim, x + 0.5, y, z + 0.5);
        }
      } else if (dim === 'end') {
        let n = 0; for (const [, m] of this.mobs) if (m.dim === dim && m.type === 'enderman') n++;
        if (n < 12) { const y = w.topY(x, z); if (y > 20 && w.get(x, y - 1, z) === BL.end_stone) this.spawnMob('enderman', dim, x + 0.5, y, z + 0.5); }
      }
    }
  },
  blockLight(w, x, y, z) {
    let s = 0; const k = w.lights.get(w.ckey(clamp(x, 0, w.SX - 1), clamp(y, 0, w.SY - 1), clamp(z, 0, w.SZ - 1)));
    if (k) for (const i of k) { const [lx, ly, lz] = w.xyz(i); s = Math.max(s, 1 - (Math.abs(lx - x) + Math.abs(ly - y) + Math.abs(lz - z)) / 13); }
    return s;
  },

  // ---------- 終界龍 ----------
  ensureDragon() {
    if (!this.worlds.end || this.info.dragonDead) return;
    const w = this.worlds.end;
    let has = false; for (const [, m] of this.mobs) if (m.type === 'dragon') has = true;
    if (!this.info.crystals) this.info.crystals = w.info.crystals.map(() => true);
    if (!has) {
      const d = this.spawnMob('dragon', 'end', w.SX / 2, 55, w.SZ / 2);
      d.hp = this.info.dragonHp || 200; d.state = 'circle'; d.ang = 0; d.chargeT = 12; d.fireT2 = 6;
      w.info.crystals.forEach((c, i) => { if (this.info.crystals[i]) { const m = this.spawnMob('crystal', 'end', c[0], c[1], c[2]); m.ci = i; } });
    }
  },
  dragonSpheres(m) {
    const f = new THREE.Vector3(-Math.sin(m.yaw) * Math.cos(m.pitch), Math.sin(m.pitch), -Math.cos(m.yaw) * Math.cos(m.pitch));
    return [[m.pos.clone(), 2.6, 'body'], [m.pos.clone().addScaledVector(f, 8.5).add(new THREE.Vector3(0, 0.6, 0)), 1.5, 'head'], [m.pos.clone().addScaledVector(f, 4.5), 1.2, 'neck'], [m.pos.clone().addScaledVector(f, -7), 1.4, 'tail']];
  },
  updateDragon(m, dt) {
    const w = this.worlds.end, c = new THREE.Vector3(w.SX / 2, 0, w.SZ / 2);
    m.hurtT -= dt;
    this.info.dragonHp = m.hp;
    if (m.state === 'dying') {
      m.deathT += dt; m.vel.set(0, 2, 0); m.pos.y += 2 * dt; m.yaw += dt * 0.5;
      if (Math.random() < 0.6) this.broadcastFx({ k: 'part', p: [m.pos.x + (Math.random() - 0.5) * 8, m.pos.y + (Math.random() - 0.5) * 4, m.pos.z + (Math.random() - 0.5) * 8], c: [1, 0.9, 0.6], n: 6, v: 6, d: 'end' });
      if (m.deathT > 5) {
        this.broadcastFx({ k: 'boom', p: [m.pos.x, m.pos.y, m.pos.z], r: 6, d: 'end' });
        this.removeMob(m);
        this.info.dragonDead = true;
        this.openExitPortal(w);
        const msg = '終界龍被打倒了！中間的傳送門打開了，走進去就能回家';
        this.chatMsg(null, msg, '#ffe060'); this.broadcast({ t: 'chat', text: msg, col: '#ffe060', sys: true });
        this.broadcastFx({ k: 'snd', s: 'win', p: [m.pos.x, m.pos.y, m.pos.z], d: 'end' });
      }
      return;
    }
    // 回血
    m.beam = null;
    let best = null, bd = 48 * 48;
    for (const [, cr] of this.mobs) if (cr.type === 'crystal' && cr.dim === 'end' && !cr.dead) { const d = cr.pos.distanceToSquared(m.pos); if (d < bd) { bd = d; best = cr; } }
    if (best) { m.hp = Math.min(200, m.hp + 2 * dt); m.beam = best.id; }
    const players = [...this.players.values()].filter(p => p.dim === 'end' && p.alive && !p.spectator && !(p === this.me && this.creative));
    m.t = (m.t || 0) + dt;
    let tgt;
    if (m.state === 'charge' && m.victim && players.includes(m.victim)) {
      tgt = m.victim.pos.clone().add(new THREE.Vector3(0, 1, 0));
      m.chargeDur += dt;
      if (m.pos.distanceTo(tgt) < 4 || m.chargeDur > 6) { m.state = 'circle'; m.chargeT = 10 + Math.random() * 8; }
    } else {
      m.state = 'circle';
      m.ang += dt * 0.28;
      tgt = new THREE.Vector3(c.x + Math.cos(m.ang) * 30, 50 + Math.sin(m.t * 0.6) * 6, c.z + Math.sin(m.ang) * 30);
      m.chargeT -= dt; m.fireT2 -= dt;
      if (players.length && m.chargeT <= 0) { m.state = 'charge'; m.victim = players[Math.floor(Math.random() * players.length)]; m.chargeDur = 0; this.broadcastFx({ k: 'snd', s: 'dragon', p: [m.pos.x, m.pos.y, m.pos.z], d: 'end' }); }
      if (players.length && m.fireT2 <= 0) {
        m.fireT2 = 5 + Math.random() * 4;
        const v = players[Math.floor(Math.random() * players.length)];
        const head = this.dragonSpheres(m)[1][0], dir = v.center().sub(head).normalize();
        const pr = new Proj('dfire', 'end', head.addScaledVector(dir, 2), dir.multiplyScalar(16), m.id); pr.dmg = 6 * DIFF_MUL[this.diff]; pr.ownerName = '終界龍';
        this.addProj(pr);
      }
    }
    const dir = tgt.clone().sub(m.pos);
    const sp = m.state === 'charge' ? 19 : 13;
    const want = dir.normalize().multiplyScalar(sp);
    m.vel.lerp(want, Math.min(1, dt * 1.4));
    m.pos.addScaledVector(m.vel, dt);
    const oy = m.yaw;
    m.yaw = Math.atan2(-m.vel.x, -m.vel.z);
    let dy = m.yaw - oy; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
    m.roll = lerp(m.roll || 0, clamp(-dy / Math.max(dt, 1e-3) * 0.15, -0.6, 0.6), Math.min(1, dt * 3));
    m.pitch = Math.atan2(m.vel.y, Math.hypot(m.vel.x, m.vel.z));
    // 撞到玩家
    for (const p of players) {
      for (const [sc, r] of this.dragonSpheres(m)) {
        if (p.center().distanceTo(sc) < r + 1) {
          p._dcd = p._dcd || 0;
          if (this.t > p._dcd) { p._dcd = this.t + 1; const k = p.pos.clone().sub(m.pos).setY(0).normalize(); this.hurtPlayerId(p.id, 10 * DIFF_MUL[this.diff], 'dragon', '終界龍', [k.x * 2, k.z * 2]); }
          break;
        }
      }
    }
  },
  killCrystal(m) {
    if (m.dead) return;
    m.dead = 0.01;
    if (m.ci != null && this.info.crystals) this.info.crystals[m.ci] = false;
    this.removeMob(m);
    this.explode('end', m.pos.clone().add(new THREE.Vector3(0, 1, 0)), 3, null, false, 'crystal');
  },
  openExitPortal(w, quiet) {
    const [cx, py, cz] = w.info.portal;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const d2 = dx * dx + dz * dz;
      if (d2 < 7 && !(dx === 0 && dz === 0)) { if (quiet) w.set(cx + dx, py, cz + dz, BL.end_portal, 0, true); else this.hostSet('end', cx + dx, py, cz + dz, BL.end_portal, 0); }
    }
    if (!quiet) this.hostSet('end', cx, py + 4, cz, BL.dragon_egg, 0);
    if (quiet && this.mesher && this.world === w) this.mesher.markBox(cx - 4, py - 1, cz - 4, cx + 4, py + 5, cz + 4);
  },

  // ---------- 投射物 ----------
  addProj(pr) {
    this.projs.set(pr.id, pr);
    this.broadcast({ t: 'pj', id: pr.id, k: pr.kind, d: pr.dim, p: [pr.pos.x, pr.pos.y, pr.pos.z], v: [pr.vel.x, pr.vel.y, pr.vel.z] });
  },
  removeProj(pr) { if (pr.mesh) this.entGroup.remove(pr.mesh); this.projs.delete(pr.id); this.broadcast({ t: 'pjr', id: pr.id }); },
  initEye(pr) {
    const S = this.getWorld('ow').info.stronghold;
    const d = new THREE.Vector3(S[0] + 0.5 - pr.pos.x, 0, S[2] + 0.5 - pr.pos.z);
    const dist = d.length(); d.normalize();
    pr.vel.set(d.x * 10, 6, d.z * 10);
    pr.eyeDist = dist; pr.g = 0;
  },
  stepProj(pr, dt, sim) {
    const K = PROJ[pr.kind];
    pr.age += dt;
    if (pr.kind === 'eye') {
      if (pr.age < 1.4) { pr.vel.y *= Math.pow(0.15, dt); }
      else pr.vel.multiplyScalar(Math.pow(0.02, dt));
      pr.pos.addScaledVector(pr.vel, dt);
      if (sim && pr.age > 2.4) {
        this.removeProj(pr);
        if (Math.random() < 0.8) this.spawnItem(newStack('eye_of_ender'), pr.dim, pr.pos.x, pr.pos.y, pr.pos.z, 0, 1, 0, 0.5);
        else this.broadcastFx({ k: 'part', p: [pr.pos.x, pr.pos.y, pr.pos.z], c: [0.3, 0.8, 0.6], n: 15, d: pr.dim });
      }
      return;
    }
    pr.vel.y -= K.g * dt;
    if (K.drag !== 1) pr.vel.multiplyScalar(Math.pow(K.drag, dt * 20));
    const w = this.worlds[pr.dim];
    if (!w) return;
    const step = pr.vel.clone().multiplyScalar(dt), len = step.length();
    if (len < 1e-5) return;
    const dir = step.clone().divideScalar(len);
    if (!sim) { pr.pos.add(step); if (pr.age > 10) this.projs.delete(pr.id); return; }
    // 打到生物／玩家
    let hitE = null, hd = len;
    for (const h of this.entityHitboxes(pr.dim)) {
      const e = h.e;
      if (e.id === pr.owner && pr.age < 0.5) continue;
      if (e.type === 'dragon') { for (const [c, r] of this.dragonSpheres(e)) { if (c.distanceTo(pr.pos) < r + len) { hitE = h; hd = 0; } } continue; }
      const min = [e.pos.x - e.hw - K.size, e.pos.y - K.size, e.pos.z - e.hw - K.size], max = [e.pos.x + e.hw + K.size, e.pos.y + e.h + K.size, e.pos.z + e.hw + K.size];
      let t0 = 0, t1 = hd, ok = true; const o = [pr.pos.x, pr.pos.y, pr.pos.z], d = [dir.x, dir.y, dir.z];
      for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < min[i] || o[i] > max[i]) { ok = false; break; } continue; } let a = (min[i] - o[i]) / d[i], b = (max[i] - o[i]) / d[i]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = false; break; } }
      if (ok) { hitE = h; hd = t0; }
    }
    const blk = w.raycast(pr.pos, dir, hitE ? hd : len, id => BINFO[id].solid);
    if (blk && (!hitE || blk.dist < hd)) hitE = null;
    if (hitE) {
      pr.pos.addScaledVector(dir, hd);
      this.projHit(pr, hitE);
      return;
    }
    if (blk) {
      pr.pos.addScaledVector(dir, Math.max(0, blk.dist - 0.05));
      this.projHitBlock(pr, blk);
      return;
    }
    pr.pos.add(step);
    if (pr.age > 12 || pr.pos.y < -20) this.removeProj(pr);
  },
  projHit(pr, h) {
    const e = h.e, ownerP = this.players.get(pr.owner), dir = pr.vel.clone().normalize();
    const kb = [dir.x * 0.5, dir.z * 0.5];
    switch (pr.kind) {
      case 'arrow': case 'fireball':
        if (h.kind === 'mob') this.damageMob(e, pr.dmg, ownerP ? ownerP.id : null, kb, pr.kind === 'arrow' ? 'arrow' : 'fire');
        else this.hurtPlayerId(e.id, pr.dmg, pr.kind === 'arrow' ? 'arrow' : 'fireball', ownerP ? ownerP.name : pr.ownerName, kb);
        if (pr.kind === 'fireball') { if (h.kind === 'mob') e.fireT = 4; }
        this.removeProj(pr);
        break;
      case 'rocket': this.rocketBoom(pr, h); break;
      case 'dfire': this.explode(pr.dim, pr.pos.clone(), 3, pr.owner, false, 'dfire'); this.removeProj(pr); break;
      case 'pearl': this.pearlLand(pr); break;
    }
  },
  projHitBlock(pr, blk) {
    const w = this.worlds[pr.dim];
    switch (pr.kind) {
      case 'arrow': this.removeProj(pr); this.broadcastFx({ k: 'snd', s: 'hit', p: [pr.pos.x, pr.pos.y, pr.pos.z], d: pr.dim }); break;
      case 'fireball': {
        const x = blk.x + blk.nx, y = blk.y + blk.ny, z = blk.z + blk.nz;
        if (w.get(x, y, z) === 0 && BINFO[w.get(x, y - 1, z)].solid) { this.hostSet(pr.dim, x, y, z, BL.fire, 0); this.fires = this.fires || []; this.fires.push({ d: pr.dim, x, y, z, t: 5 }); }
        this.removeProj(pr); break;
      }
      case 'rocket': this.rocketBoom(pr, null); break;
      case 'dfire': this.explode(pr.dim, pr.pos.clone(), 3, pr.owner, false, 'dfire'); this.removeProj(pr); break;
      case 'pearl': this.pearlLand(pr); break;
    }
  },
  rocketBoom(pr, h) {
    const G = GUNS.rpg7, ownerP = this.players.get(pr.owner);
    if (h) {
      if (h.kind === 'mob') this.damageMob(h.e, G.dmg, pr.owner, null, 'gun');
      else this.hurtPlayerId(h.e.id, G.dmg, 'gun', ownerP ? ownerP.name : '', null);
    }
    // 波及傷害：15 ÷ 和爆炸中心的格數
    const c = pr.pos.clone();
    for (const hh of this.entityHitboxes(pr.dim)) {
      if (h && hh.e === h.e) continue;
      const ctr = hh.e.type === 'dragon' ? hh.e.pos : new THREE.Vector3(hh.e.pos.x, hh.e.pos.y + hh.e.h / 2, hh.e.pos.z);
      const d = ctr.distanceTo(c);
      if (d > 6) continue;
      const dmg = G.splash / Math.max(1, d);
      const k = ctr.clone().sub(c).setY(0).normalize();
      if (hh.kind === 'mob') this.damageMob(hh.e, dmg, pr.owner, [k.x * 1.5, k.z * 1.5], 'gun');
      else this.hurtPlayerId(hh.e.id, dmg, 'explode', ownerP ? ownerP.name : '', [k.x * 1.5, k.z * 1.5]);
    }
    this.explode(pr.dim, c, 2.6, pr.owner, true, 'rocket', true);
    this.removeProj(pr);
  },
  pearlLand(pr) {
    const p = this.players.get(pr.owner);
    this.removeProj(pr);
    this.broadcastFx({ k: 'part', p: [pr.pos.x, pr.pos.y, pr.pos.z], c: [0.4, 0.1, 0.6], n: 16, d: pr.dim });
    if (!p || p.dim !== pr.dim) return;
    const pos = [pr.pos.x, pr.pos.y + 0.1, pr.pos.z];
    if (p === this.me) { this.me.pos.set(...pos); this.me.vel.set(0, 0, 0); this.hurtLocal(5, 'fall'); SFX.play('pearl'); }
    else this.net.to(p.id, { t: 'tp', p: pos, dmg: 5 });
  },
  // ---------- 爆炸 ----------
  explode(dim, c, power, src, breakBlocks, kind, noEntDmg) {
    const w = this.getWorld(dim);
    const cells = [];
    if (breakBlocks) {
      const R = Math.ceil(power);
      for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) {
        const d = Math.sqrt(x * x + y * y + z * z);
        if (d > power * (0.65 + Math.random() * 0.45)) continue;
        const bx = Math.floor(c.x + x), by = Math.floor(c.y + y), bz = Math.floor(c.z + z);
        const id = w.get(bx, by, bz);
        if (!id || BINFO[id].blast >= 50) continue;
        if (id === BL.tnt) { w.set(bx, by, bz, 0, 0); cells.push(bx, by, bz); this.primeTNT(dim, bx + 0.5, by, bz + 0.5, 0.5 + Math.random()); continue; }
        if (Math.random() < 0.25) { const dr = BINFO[id].drop; if (dr && IT[dr]) this.spawnItem(newStack(dr), dim, bx + 0.5, by + 0.5, bz + 0.5, (Math.random() - 0.5) * 4, 3, (Math.random() - 0.5) * 4); }
        w.set(bx, by, bz, 0, 0);
        if (id === BL.obsidian) this.checkPortalBreak(bx, by, bz, dim);
        cells.push(bx, by, bz);
      }
      this.broadcast({ t: 'boom', d: dim, cells });
    }
    this.broadcastFx({ k: 'boom', p: [c.x, c.y, c.z], r: power, d: dim, s: kind === 'rocket' ? 'rpgboom' : 'boom' });
    if (noEntDmg) return;
    const srcP = this.players.get(src), srcM = this.mobs.get(src);
    const name = srcP ? srcP.name : kind === 'creeper' ? '苦力怕' : kind === 'dfire' ? '終界龍' : 'TNT';
    const mul = srcM && srcM.D.hostile ? DIFF_MUL[this.diff] : 1;
    for (const h of this.entityHitboxes(dim)) {
      const e = h.e;
      if (e.type === 'dragon') continue;
      const ctr = new THREE.Vector3(e.pos.x, e.pos.y + e.h / 2, e.pos.z);
      const d = ctr.distanceTo(c);
      if (d > power * 2) continue;
      const k = 1 - d / (power * 2);
      const dmg = Math.round(k * power * 5.5 * mul);
      const kv = ctr.clone().sub(c).normalize();
      const kb = [kv.x * k * 3, kv.z * k * 3];
      if (h.kind === 'mob') { if (e.type === 'crystal') { this.killCrystal(e); continue; } this.damageMob(e, dmg, srcP ? srcP.id : null, kb, 'explode'); }
      else this.hurtPlayerId(e.id, dmg, 'explode', name, kb);
    }
  },
  primeTNT(dim, x, y, z, fuse) {
    const t = { id: newId(), dim, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(0, 4, 0), fuse, hw: 0.49, h: 0.98, mesh: null };
    this.tnts.push(t);
    this.broadcast({ t: 'tnt', id: t.id, d: dim, p: [x, y, z], f: fuse });
    this.broadcastFx({ k: 'snd', s: 'fuse', p: [x, y, z], d: dim });
  },
  updateTNT(dt, sim) {
    for (let i = this.tnts.length - 1; i >= 0; i--) {
      const t = this.tnts[i], w = this.worlds[t.dim];
      t.fuse -= dt;
      if (w) { t.vel.y -= GRAV * dt; moveEntity(w, t, dt); }
      if (t.fuse <= 0) {
        if (t.mesh) this.entGroup.remove(t.mesh);
        this.tnts.splice(i, 1);
        if (sim) this.explode(t.dim, t.pos.clone().add(new THREE.Vector3(0, 0.5, 0)), 4, null, true, 'tnt');
      }
    }
  },
  // ---------- 傳送門 ----------
  tryLightPortal(w, x, y, z) {
    if (w.dim === 'end' || w.dim === 'gta') return false;
    for (const ax of [0, 2]) {
      const seen = new Set(), q = [[x, y, z]], cells = [];
      let ok = true;
      while (q.length && ok) {
        const [cx, cy, cz] = q.pop(); const k = cx + ',' + cy + ',' + cz;
        if (seen.has(k)) continue; seen.add(k);
        const id = w.get(cx, cy, cz);
        if (id === BL.obsidian) continue;
        if (id !== 0 && id !== BL.fire) { ok = false; break; }
        cells.push([cx, cy, cz]);
        if (cells.length > 21) { ok = false; break; }
        q.push([cx, cy + 1, cz], [cx, cy - 1, cz]);
        if (ax === 0) q.push([cx + 1, cy, cz], [cx - 1, cy, cz]); else q.push([cx, cy, cz + 1], [cx, cy, cz - 1]);
      }
      if (!ok || cells.length < 6) continue;
      // 要是長方形
      const xs = cells.map(c => (ax === 0 ? c[0] : c[2])), ys = cells.map(c => c[1]);
      const w0 = Math.max(...xs) - Math.min(...xs) + 1, h0 = Math.max(...ys) - Math.min(...ys) + 1;
      if (w0 * h0 !== cells.length || w0 < 2 || h0 < 3) continue;
      for (const [cx, cy, cz] of cells) this.hostSet(w.dim, cx, cy, cz, BL.nether_portal, ax);
      return true;
    }
    return false;
  },
  checkPortalBreak(x, y, z, dim) {
    const w = this.getWorld(dim || this.world.dim);
    const q = [];
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (w.get(x + dx, y + dy, z + dz) === BL.nether_portal) q.push([x + dx, y + dy, z + dz]);
    if (!this.isHost) return;
    let n = 0;
    while (q.length && n < 64) {
      const [cx, cy, cz] = q.pop();
      if (w.get(cx, cy, cz) !== BL.nether_portal) continue;
      this.hostSet(w.dim, cx, cy, cz, 0, 0); n++;
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (w.get(cx + dx, cy + dy, cz + dz) === BL.nether_portal) q.push([cx + dx, cy + dy, cz + dz]);
    }
  },
  portalTarget(from, to, x, y, z) {
    for (const L of this.info.links) {
      const a = L[from];
      if (a && Math.abs(a[0] - x) < 5 && Math.abs(a[2] - z) < 5 && Math.abs(a[1] - y) < 6) return L[to];
    }
    const w = this.getWorld(to);
    let mx, mz;
    const oc = this.getWorld('ow').SX / 2;
    if (to === 'nether') { mx = Math.round(w.SX / 2 + (x - oc) / 3); mz = Math.round(w.SZ / 2 + (z - oc) / 3); }
    else { mx = Math.round(oc + (x - 64) * 3); mz = Math.round(oc + (z - 64) * 3); }
    mx = clamp(mx, 8, w.SX - 10); mz = clamp(mz, 8, w.SZ - 10);
    // 附近已經有傳送門就用那個
    for (const L of this.info.links) { const b = L[to]; if (b && Math.abs(b[0] - mx) < 12 && Math.abs(b[2] - mz) < 12) { const link = {}; link[from] = [x, y, z]; link[to] = b; this.info.links.push(link); return b; } }
    let py = -1;
    if (to === 'nether') {
      for (let yy = 24; yy < 56 && py < 0; yy++) {
        let ok = BINFO[w.get(mx, yy - 1, mz)].solid && BINFO[w.get(mx + 1, yy - 1, mz)].solid;
        for (let dy = 0; dy < 4 && ok; dy++) for (let dx = -1; dx <= 2 && ok; dx++) if (w.get(mx + dx, yy + dy, mz) !== 0) ok = false;
        if (ok) py = yy;
      }
      if (py < 0) py = 32;
    } else {
      py = w.topY(mx, mz);
      if (py <= SEA) py = SEA + 1;
    }
    // 蓋一個傳送門＋平台
    const S = (xx, yy, zz, id, m) => this.hostSet(to, xx, yy, zz, id, m || 0);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 2; dx++) {
      if (!BINFO[w.get(mx + dx, py - 1, mz + dz)].solid || w.get(mx + dx, py - 1, mz + dz) === B_LAVA) S(mx + dx, py - 1, mz + dz, BL.obsidian);
      for (let dy = 0; dy < 4; dy++) if (dz !== 0 && w.get(mx + dx, py + dy, mz + dz) !== 0) S(mx + dx, py + dy, mz + dz, 0);
    }
    for (let dy = -1; dy <= 3; dy++) for (let dx = -1; dx <= 2; dx++) {
      const frame = dx === -1 || dx === 2 || dy === -1 || dy === 3;
      S(mx + dx, py + dy, mz, frame ? BL.obsidian : BL.nether_portal, 0);
    }
    const t = [mx, py, mz];
    const link = {}; link[from] = [x, y, z]; link[to] = t; this.info.links.push(link);
    return t;
  },
  checkEndPortal(w, x, y, z) {
    for (let cz = z - 4; cz <= z + 4; cz++) for (let cx = x - 4; cx <= x + 4; cx++) {
      let all = true, frames = 0;
      for (let dz = -2; dz <= 2 && all; dz++) for (let dx = -2; dx <= 2; dx++) {
        const ring = (Math.abs(dx) === 2) !== (Math.abs(dz) === 2);
        if (!ring) continue;
        const id = w.get(cx + dx, y, cz + dz);
        if (id === BL.end_portal_frame_eye) frames++;
        else { all = false; break; }
      }
      if (all && frames === 12) {
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.hostSet('ow', cx + dx, y, cz + dz, BL.end_portal, 0);
        this.broadcastFx({ k: 'snd', s: 'portal', p: [cx, y, cz], d: 'ow' });
        const msg = '終界傳送門打開了！';
        this.chatMsg(null, msg, '#80ffd0'); this.broadcast({ t: 'chat', text: msg, col: '#80ffd0', sys: true });
        return;
      }
    }
  },

  // ---------- 熔爐 ----------
  tickFurnaces(dt) {
    this._fT = (this._fT || 0) + dt;
    if (this._fT < 0.25) return;
    const step = this._fT; this._fT = 0;
    for (const dim in this.worlds) {
      const w = this.worlds[dim];
      for (const [i, t] of w.tiles) {
        if (t.type !== 'furnace') continue;
        const [x, y, z] = w.xyz(i);
        const [inp, fuel, out] = t.slots;
        const res = inp && smeltResult(inp.id, this.gunMode);
        const canCook = res && (!out || (out.id === res && out.n < maxStack(res)));
        let changed = false;
        if (t.burn > 0) t.burn -= step;
        if (t.burn <= 0 && canCook && fuel && fuelValue(fuel.id)) {
          t.burn = t.burnMax = fuelValue(fuel.id) * 1.0 / 8 * SMELT_TIME;
          fuel.n--; if (fuel.n <= 0) t.slots[1] = null;
          changed = true;
        }
        if (t.burn > 0 && canCook) {
          t.cook += step;
          if (t.cook >= SMELT_TIME) {
            t.cook = 0; inp.n--; if (inp.n <= 0) t.slots[0] = null;
            if (out) out.n++; else t.slots[2] = newStack(res, 1);
            changed = true;
          }
        } else t.cook = Math.max(0, t.cook - step * 2);
        const lit = t.burn > 0, id = w.get(x, y, z);
        if (lit && id === BL.furnace) this.hostSet(dim, x, y, z, BL.lit_furnace, w.getMeta(x, y, z));
        if (!lit && id === BL.lit_furnace) this.hostSet(dim, x, y, z, BL.furnace, w.getMeta(x, y, z));
        if (t.burn > 0 || changed) this.pushTile(dim, x, y, z);
      }
    }
  },
  pushTile(dim, x, y, z, except) {
    if (this.mode !== 'host' || !this.subs) return;
    const k = dim + ':' + x + ',' + y + ',' + z, s = this.subs[k];
    if (!s || !s.size) return;
    const w = this.worlds[dim], data = w.tiles.get(w.idx(x, y, z)) || null;
    for (const pid of s) if (pid !== except) this.net.to(pid, { t: 'tile', d: dim, x, y, z, data });
  },
  tileChanged(pos) {
    // 本地修改了箱子／熔爐
    if (this.isHost) this.pushTile(pos.dim, pos.x, pos.y, pos.z);
    else { const w = this.worlds[pos.dim]; this.send({ t: 'tileset', d: pos.dim, x: pos.x, y: pos.y, z: pos.z, data: w.tiles.get(w.idx(pos.x, pos.y, pos.z)) || null }); }
  },

  // ---------- 房主每幀 ----------
  simulate(dt) {
    for (const [, m] of this.mobs) {
      if (!this.worlds[m.dim]) continue;
      let active = m.type === 'dragon' || m.type === 'crystal';
      if (!active) for (const [, p] of this.players) if (p.dim === m.dim && p.pos.distanceToSquared(m.pos) < 96 * 96) { active = true; break; }
      if (active) this.updateMob(m, dt);
    }
    // 生物互相推開
    const arr = [...this.mobs.values()];
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const a = arr[i], b = arr[j];
      if (a.dim !== b.dim || a.D.fly || b.D.fly || a.type === 'crystal' || b.type === 'crystal') continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz, r = a.hw + b.hw;
      if (d2 < r * r && d2 > 1e-6 && Math.abs(a.pos.y - b.pos.y) < 1.5) { const d = Math.sqrt(d2), push = (r - d) * 2; a.vel.x -= dx / d * push; a.vel.z -= dz / d * push; b.vel.x += dx / d * push; b.vel.z += dz / d * push; }
    }
    for (const [, pr] of this.projs) this.stepProj(pr, dt, true);
    this.updateTNT(dt, true);
    this.spawnTick(dt);
    this.tickFurnaces(dt);
    if (this.fires) for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i]; f.t -= dt; if (f.t <= 0) { const w = this.worlds[f.d]; if (w && w.get(f.x, f.y, f.z) === BL.fire) this.hostSet(f.d, f.x, f.y, f.z, 0, 0); this.fires.splice(i, 1); } }
    // 大家都在睡覺 → 天亮
    const ow = [...this.players.values()].filter(p => p.dim === this.home && p.alive && !p.spectator);
    if (ow.length && ow.every(p => p.sleeping > 0) && this.dayInfo().night) {
      this.time = Math.ceil(this.time / DAY_LEN) * DAY_LEN + 2;
      for (const p of ow) p.sleeping = 0;
      this.chatMsg(null, '天亮了！', '#ffe060'); this.broadcast({ t: 'chat', text: '天亮了！', col: '#ffe060', sys: true });
    }
    // 其他玩家（遠端）動畫平滑
    for (const [, p] of this.players) if (!p.local) { p.pos.lerp(p.netPos, Math.min(1, dt * 12)); }
  },
  clientSim(dt) {
    for (const [, m] of this.mobs) {
      const k = Math.min(1, dt * 10);
      const ox = m.pos.x, oz = m.pos.z;
      if (m.pos.distanceToSquared(m.netPos) > 100) m.pos.copy(m.netPos); else m.pos.lerp(m.netPos, k);
      m.vel.set((m.pos.x - ox) / Math.max(dt, 1e-3), 0, (m.pos.z - oz) / Math.max(dt, 1e-3));
      let dy = m.netYaw - m.yaw; while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU; m.yaw += dy * k;
      m.hurtT -= dt; if (m.dead > 0) m.dead -= dt;
    }
    for (const [, p] of this.players) if (!p.local) { const ox = p.pos.x, oz = p.pos.z; p.pos.lerp(p.netPos, Math.min(1, dt * 12)); p.netSpd = Math.hypot(p.pos.x - ox, p.pos.z - oz) / Math.max(dt, 1e-3); }
    for (const [, pr] of this.projs) this.stepProj(pr, dt, false);
    this.updateTNT(dt, false);
  },

  // ---------- 連線同步 ----------
  netTick(dt) {
    if (this.mode === 'solo' || !this.net) return;
    this.lastNet += dt;
    if (this.lastNet < 0.1) return;
    this.lastNet = 0;
    const me = this.me;
    const st = [me.id, me.name, me.dim, +me.pos.x.toFixed(2), +me.pos.y.toFixed(2), +me.pos.z.toFixed(2), +me.yaw.toFixed(2), +me.pitch.toFixed(2), me.held() ? me.held().id : '', me.sneak ? 1 : 0, me.armor.map(a => a && a.id), me.alive && !me.spectator ? 1 : 0, this.swingT > 0 ? 1 : 0, this.creative ? 1 : 0, me.sleeping > 0 ? 1 : 0, me.wanted || 0, me.variant, me.veh || 0];
    if (this.mode === 'client') {
      this.send({ t: 'st', s: st });
      this._pdT = (this._pdT || 0) + 1;
      if (this._pdT > 50) { this._pdT = 0; this.send({ t: 'pdata', data: me.data() }); }
      return;
    }
    // 房主：玩家狀態＋時間
    const ps = [st];
    for (const [, p] of this.players) if (!p.local && p.netState) ps.push(p.netState);
    this.net.all({ t: 'ps', ps, time: this.time });
    // 每個客戶端只送他所在維度的生物
    for (const id of this.net.ids()) {
      const p = this.players.get(id); if (!p) continue;
      const ms = [];
      for (const [, m] of this.mobs) if (m.dim === p.dim && (m.type === 'dragon' || m.type === 'crystal' || m.pos.distanceToSquared(p.pos) < 100 * 100)) ms.push([m.id, m.type, +m.pos.x.toFixed(2), +m.pos.y.toFixed(2), +m.pos.z.toFixed(2), +m.yaw.toFixed(2), Math.ceil(m.hp), (m.hurtT > 0 ? 1 : 0) | (m.dead > 0 ? 2 : 0) | (m.angry > 0 ? 4 : 0), +(m.fuse || 0).toFixed(2), +(m.pitch || 0).toFixed(2), m.beam || 0]);
      this.net.to(id, { t: 'ms', d: p.dim, ms });
    }
  },
  // 房主收到客戶端訊息
  onNet(cid, m) {
    if (m.t === 'st') {
      const s = m.s;
      let p = this.players.get(cid);
      if (!p) { p = new Player(cid, s[1], false); this.players.set(cid, p); }
      this.applyPState(p, s);
      p.netState = s;
      return;
    }
    if (m.t === 'chat') { this.chatMsg(m.sys ? null : (this.players.get(cid) || {}).name, m.text, m.col); this.broadcast(m, cid); return; }
    if (m.t === 'fx') { this.doFx(m); this.broadcast(m, cid); return; }
    this.handleReq(cid, m);
  },
  applyPState(p, s) {
    p.name = s[1];
    if (p.dim !== s[2]) { p.dim = s[2]; p.pos.set(s[3], s[4], s[5]); }
    p.netPos.set(s[3], s[4], s[5]); p.yaw = s[6]; p.pitch = s[7]; p.heldId = s[8]; p.sneak = !!s[9]; p.armorIds = s[10] || [null, null, null, null];
    p.alive = !!s[11]; p.swing = s[12] ? 0.5 : 0; p.creative = !!s[13]; p.sleeping = s[14] ? 3 : 0;
    if (p.pos.distanceToSquared(p.netPos) > 64) p.pos.copy(p.netPos);
  },
  // 新玩家加入（房主）
  playerJoined(cid, name) {
    const p = new Player(cid, name, false);
    const pd = this.pdata[name];
    if (pd) p.load(pd); else { this.placeAtSpawn(p); if (this.gta) this.starterKit(p); }
    p.netPos.copy(p.pos);
    this.players.set(cid, p);
    const w = this.getWorld(p.dim);
    if (p.dim === 'end') this.ensureDragon();
    const items = [...this.items.values()].map(it => [it.id, it.stack, it.dim, it.pos.x, it.pos.y, it.pos.z]);
    const init = { meta: this.meta, time: this.time, info: this.info, dim: p.dim, ch: Array.from(w.exportChanges()), tiles: [...w.tiles], you: Object.assign(p.data(), { id: cid }), items, isNew: !pd };
    this.net.to(cid, { t: 'init', init });
    this.chatMsg(null, name + ' 加入了遊戲', '#ffe060');
    this.broadcast({ t: 'chat', text: name + ' 加入了遊戲', col: '#ffe060', sys: true }, cid);
  },
  playerLeft(cid) {
    const p = this.players.get(cid); if (!p) return;
    this.pdata[p.name] = Object.assign(this.pdata[p.name] || {}, { pos: [p.pos.x, p.pos.y, p.pos.z], dim: p.dim });
    if (p.model) this.entGroup.remove(p.model.group);
    this.players.delete(cid);
    this.chatMsg(null, p.name + ' 離開了遊戲', '#ffe060');
    this.broadcast({ t: 'pleft', id: cid });
    this.broadcast({ t: 'chat', text: p.name + ' 離開了遊戲', col: '#ffe060', sys: true });
  },
  // 客戶端：套用房主送來的開始資料
  applyInit(init) {
    this.time = init.time; this.info = init.info;
    this.pendingDim = {}; this.pendingDim[init.dim] = { ch: init.ch, tiles: init.tiles };
    const w = this.getWorld(init.dim);
    this.me.load(init.you);
    this.me.id = init.you.id; this.players.clear(); this.players.set(this.me.id, this.me);
    for (const [id, s, d, x, y, z] of init.items || []) { const it = new ItemEnt(s, d, x, y, z, 0, 0, 0, id); it.pickDelay = 0; this.items.set(id, it); }
  },
  // 客戶端收到房主訊息
  onHostMsg(m) {
    switch (m.t) {
      case 'ps': {
        this.time = m.time;
        const seen = new Set();
        for (const s of m.ps) {
          seen.add(s[0]);
          if (s[0] === this.me.id) continue;
          let p = this.players.get(s[0]);
          if (!p) { p = new Player(s[0], s[1], false); p.pos.set(s[3], s[4], s[5]); this.players.set(s[0], p); }
          this.applyPState(p, s);
        }
        for (const [id, p] of this.players) if (!seen.has(id) && !p.local) { if (p.model) this.entGroup.remove(p.model.group); this.players.delete(id); }
        break;
      }
      case 'pleft': { const p = this.players.get(m.id); if (p) { if (p.model) this.entGroup.remove(p.model.group); this.players.delete(m.id); } break; }
      case 'ms': {
        if (m.d !== this.world.dim) break;
        const seen = new Set();
        for (const a of m.ms) {
          const [id, type, x, y, z, yaw, hp, fl, fuse, pitch, beam] = a;
          seen.add(id);
          let mob = this.mobs.get(id);
          if (!mob) { mob = new Mob(type, m.d, x, y, z, id); mob.yaw = yaw; this.mobs.set(id, mob); }
          mob.netPos.set(x, y, z); mob.netYaw = yaw; mob.hp = hp; mob.dim = m.d;
          if (fl & 1) mob.hurtT = 0.15; if (fl & 2) mob.dead = Math.max(mob.dead, 0.1); mob.angry = fl & 4 ? 1 : 0; mob.fuse = fuse; mob.pitch = pitch; mob.beam = beam || null;
          if (type === 'dragon') { mob.roll = 0; }
        }
        for (const [id, mob] of this.mobs) if (!seen.has(id)) { this.removeModel(mob); this.mobs.delete(id); }
        break;
      }
      case 'blk': { const w = this.worlds[m.d]; if (w) w.set(m.x, m.y, m.z, m.id, m.m); break; }
      case 'boom': { const w = this.worlds[m.d]; if (w) for (let i = 0; i < m.cells.length; i += 3) w.set(m.cells[i], m.cells[i + 1], m.cells[i + 2], 0, 0); break; }
      case 'fx': this.doFx(m); break;
      case 'is': { const old = this.items.get(m.id); if (old) { old.stack = m.s; if (old.mesh) { this.entGroup.remove(old.mesh); old.mesh = null; } break; } const it = new ItemEnt(m.s, m.d, m.p[0], m.p[1], m.p[2], m.v[0], m.v[1], m.v[2], m.id); it.pickDelay = m.dl || 0.5; this.items.set(m.id, it); break; }
      case 'ir': { const it = this.items.get(m.id); if (it) { if (it.mesh) this.entGroup.remove(it.mesh); this.items.delete(m.id); } break; }
      case 'give': { const left = this.me.add(m.s); if (left) this.send({ t: 'drop', s: Object.assign({}, m.s, { n: left }), d: this.world.dim, p: [this.me.pos.x, this.me.pos.y + 1, this.me.pos.z], v: [0, 0, 0] }); SFX.play('pickup'); break; }
      case 'pj': { const pr = new Proj(m.k, m.d, new THREE.Vector3(...m.p), new THREE.Vector3(...m.v), null, m.id); this.projs.set(m.id, pr); break; }
      case 'pjr': { const pr = this.projs.get(m.id); if (pr) { if (pr.mesh) this.entGroup.remove(pr.mesh); this.projs.delete(m.id); } break; }
      case 'tnt': { this.tnts.push({ id: m.id, dim: m.d, pos: new THREE.Vector3(...m.p), vel: new THREE.Vector3(0, 4, 0), fuse: m.f, hw: 0.49, h: 0.98 }); break; }
      case 'hurt': this.hurtLocal(m.dmg, m.cause, m.from, m.kb); break;
      case 'tp': this.me.pos.set(...m.p); this.me.vel.set(0, 0, 0); if (m.dmg) this.hurtLocal(m.dmg, 'fall'); SFX.play('pearl'); break;
      case 'chat': this.chatMsg(m.sys ? null : m.name, m.text, m.col); break;
      case 'tile': { const w = this.worlds[m.d]; if (!w) break; const i = w.idx(m.x, m.y, m.z); if (m.data) w.tiles.set(i, m.data); else w.tiles.delete(i); if (UI.screen && UI.tilePos && UI.tilePos.dim === m.d && UI.tilePos.x === m.x && UI.tilePos.y === m.y && UI.tilePos.z === m.z) UI.render(); break; }
      case 'travelTo': {
        this.pendingDim = this.pendingDim || {}; this.pendingDim[m.to] = { ch: m.ch, tiles: m.tiles, force: true };
        if (m.info) { const won = this.info.won; this.info = m.info; this.info.won = Object.assign({}, m.info.won, won); }
        if (this.worlds[m.to]) { this.applyPending(this.worlds[m.to]); }
        if (!m.pos) { const first = this.info.won[this.me.name] === 0.5; this.info.won[this.me.name] = 1; this.setDim('ow'); this.respawnPos(this.me, true); this.pendingTravel = null; if (first) UI.showCredits(); break; }
        this.setDim(m.to); this.me.pos.set(...m.pos); this.me.vel.set(0, 0, 0); this.pendingTravel = null;
        break;
      }
      case 'dimdata': { this.info = m.info || this.info; this.pendingDim = this.pendingDim || {}; this.pendingDim[m.d] = { ch: m.ch, tiles: m.tiles, force: true }; if (this.worlds[m.d]) this.applyPending(this.worlds[m.d]); if (this._afterDim) { const f = this._afterDim; this._afterDim = null; f(); } break; }
    }
  },
  applyPending(w) {
    const pd = this.pendingDim && this.pendingDim[w.dim];
    if (!pd) return;
    delete this.pendingDim[w.dim];
    if (pd.ch) for (let k = 0; k < pd.ch.length; k += 2) { const [x, y, z] = w.xyz(pd.ch[k]); w.set(x, y, z, pd.ch[k + 1] & 255, pd.ch[k + 1] >> 8, true); }
    if (pd.tiles) { w.tiles.clear(); for (const [i, t] of pd.tiles) w.tiles.set(i, t); }
    if (this.mesher && this.world === w) { for (const k of [...this.mesher.built]) this.mesher.dirty.add(k); }
  },

  // ---------- 聊天 ----------
  chatMsg(name, text, col) {
    this.chat.push({ name, text, col, t: performance.now() });
    if (this.chat.length > 60) this.chat.shift();
    UI.renderChat();
  },
  sendChat(text) {
    text = String(text).slice(0, 120).trim(); if (!text) return;
    if (text.startsWith('/')) { this.command(text); return; }
    this.chatMsg(this.me.name, text);
    if (this.mode === 'client') this.send({ t: 'chat', name: this.me.name, text });
    else this.broadcast({ t: 'chat', name: this.me.name, text });
  },
  command(text) {
    const [cmd, ...a] = text.slice(1).split(/\s+/);
    const ok = this.creative || this.meta.cheats;
    const say = (t, c) => this.chatMsg(null, t, c || '#aaa');
    if (cmd === 'time' && ok && this.isHost) { const v = a[1] === 'night' || a[0] === 'night' ? DAY_LEN * 0.6 : DAY_LEN * 0.05; this.time = Math.floor(this.time / DAY_LEN) * DAY_LEN + v; say('時間已設定'); return; }
    if (cmd === 'give' && ok) { const id = a[0], n = +a[1] || 1; if (IT[id]) { this.me.add(newStack(id, Math.min(n, 999))); say('給你 ' + IT[id].zh + ' ×' + n); } else say('沒有這個物品：' + id); return; }
    if (cmd === 'seed') { say('種子：' + this.seed); return; }
    if (cmd === 'tp' && ok) { this.me.pos.set(+a[0], +a[1], +a[2]); return; }
    say('指令：/seed' + (ok ? '、/time day|night、/give 物品 數量、/tp x y z' : '（創造模式可以用更多指令）'));
  },

  // ---------- 存檔 ----------
  async saveWorld() {
    if (!this.isHost || this.over) return;
    const changes = Object.assign({}, this.save.changes || {}), tiles = Object.assign({}, this.save.tiles || {});
    for (const dim in this.worlds) { const w = this.worlds[dim]; changes[dim] = w.exportChanges(); tiles[dim] = [...w.tiles]; }
    this.pdata[this.me.name] = this.me.alive ? this.me.data() : Object.assign(this.me.data(), { hp: 20, pos: this.me.spawn ? [this.me.spawn.x, this.me.spawn.y + 1, this.me.spawn.z] : this.getWorld('ow').info.spawn, dim: this.me.spawn ? this.me.spawn.dim : 'ow' });
    for (const [, p] of this.players) if (!p.local && this.pdata[p.name]) this.pdata[p.name] = Object.assign(this.pdata[p.name], { pos: [p.pos.x, p.pos.y, p.pos.z], dim: p.dim });
    const data = { v: 1, changes, tiles, time: this.time, info: this.info, players: this.pdata, animalsSpawned: true, owner: this.me.name };
    this.save = data;
    await Store.put('w_' + this.meta.id, data);
    Saves.touch(this.meta.id);
  },
});
