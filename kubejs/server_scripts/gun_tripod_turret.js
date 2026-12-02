// =========================================================================
// СТАНКОВОЕ ОРУЖИЕ SCORCHED GUNS НА ТРЕНОГЕ (KubeJS 7 / NeoForge 1.21.1)
// Прямой вызов нативной баллистики и снарядов Scorched Guns (ProjectileManager)
// =========================================================================
var cdMap = {};
var mountTime = {};
var playerGrenadePref = {};

// Подключаем внутреннюю фабрику снарядов Scorched Guns (если доступна в classpath)
var ScgunsProjManager = null;
try {
  ScgunsProjManager = Java.loadClass('top.ribs.scguns.common.ProjectileManager');
} catch (e) {
  ScgunsProjManager = null;
}

var TURRET_SPECS = {
  'scguns:gattaler':      { type: 'mg',     cd: 2,  spd: 5.2, grav: 0.015, dmg: 11.0, sound: 'scguns:item.gattaler.fire',      ammo: ['scguns:advanced_round', 'scguns:standard_copper_round', 'scguns:compact_copper_round'] },
  'scguns:thunderhead':   { type: 'mg',     cd: 2,  spd: 5.4, grav: 0.012, dmg: 12.5, sound: 'scguns:item.thunderhead.fire',   ammo: ['scguns:advanced_round', 'scguns:standard_copper_round', 'scguns:energy_cell'] },
  'scguns:spitfire':      { type: 'flame',  cd: 1,  spd: 1.4, grav: 0.005, dmg: 4.5,  sound: 'scguns:item.spitfire.fire',      ammo: ['scguns:blaze_fuel', 'minecraft:blaze_powder', 'scguns:standard_copper_round'] },
  'scguns:earths_corpse': { type: 'mg',     cd: 3,  spd: 5.5, grav: 0.010, dmg: 14.0, sound: 'scguns:item.earths_corpse.fire', ammo: ['scguns:advanced_round', 'scguns:gibbs_round', 'scguns:standard_copper_round'] },
  'scguns:cogloader':     { type: 'mg',     cd: 3,  spd: 5.0, grav: 0.018, dmg: 11.5, sound: 'scguns:item.cogloader.fire',     ammo: ['scguns:standard_copper_round', 'scguns:advanced_round'] },
  'scguns:dozier_rl':     { type: 'rocket', cd: 22, spd: 2.35, grav: 0.005, dmg: 24.0, sound: 'scguns:item.dozier_rl.fire',    ammo: ['scguns:rocket', 'scguns:microjet'] },
  'scguns:hammer_gl':     { type: 'gl',     cd: 16, spd: 1.45, grav: 0.065, dmg: 16.0, sound: 'scguns:item.hammer_gl.fire',    ammo: ['scguns:he_grenade_round', 'scguns:fire_grenade_round', 'scguns:gas_grenade_round', 'scguns:bouncy_grenade_round'] },
  'scguns:triquetra':     { type: 'gl',     cd: 12, spd: 1.55, grav: 0.060, dmg: 16.0, sound: 'scguns:item.triquetra.fire',    ammo: ['scguns:he_grenade_round', 'scguns:fire_grenade_round', 'scguns:gas_grenade_round', 'scguns:bouncy_grenade_round'] }
};

var GRENADE_TYPES = [
  'scguns:he_grenade_round',
  'scguns:fire_grenade_round',
  'scguns:gas_grenade_round',
  'scguns:bouncy_grenade_round'
];

var GRENADE_NAMES = {
  'scguns:he_grenade_round': '§cФугасная (HE)',
  'scguns:fire_grenade_round': '§6Зажигательная (Fire)',
  'scguns:gas_grenade_round': '§2Газовая (Gas)',
  'scguns:bouncy_grenade_round': '§bПрыгающая (Bouncy)'
};

function normAng(d) {
  let a = d % 360;
  return a > 180 ? a - 360 : (-180 > a ? a + 360 : a);
}

function clampV(v, mn, mx) {
  return mn > v ? mn : (v > mx ? mx : v);
}

function getVec(yaw, pitch) {
  let yr = yaw * 0.01745329;
  let pr = pitch * 0.01745329;
  let cp = Math.cos(pr);
  return { x: -Math.sin(yr) * cp, y: -Math.sin(pr), z: Math.cos(yr) * cp };
}

function getPlayerYaw(pl) {
  let y = Number(pl.yRot !== undefined ? pl.yRot : (pl.yaw || 0));
  return isNaN(y) ? 0 : y;
}

function getPlayerPitch(pl) {
  let p = Number(pl.xRot !== undefined ? pl.xRot : (pl.pitch || 0));
  return isNaN(p) ? 0 : p;
}

function findDisp(lvl, bx, by, bz) {
  let list = lvl.getEntitiesWithin(AABB.of(bx - 1, by - 1, bz - 1, bx + 2, by + 3, bz + 2));
  for (let i = 0; list.length > i; i++) {
    if (list[i].tags.contains('tp_disp')) return list[i];
  }
  return null;
}

function getTag(ent, pref) {
  if (!ent) return null;
  let arr = ent.tags.toArray();
  for (let i = 0; arr.length > i; i++) {
    let s = String(arr[i]);
    if (s.startsWith(pref)) return s.substring(pref.length);
  }
  return null;
}

function clearMountTag(pl) {
  let arr = pl.tags.toArray();
  for (let i = 0; arr.length > i; i++) {
    let s = String(arr[i]);
    if (s.startsWith('tp_mnt:')) pl.tags.remove(s);
  }
}

function takeAmmoTyped(pl, spec) {
  if (pl.isCreative()) {
    if (spec.type == 'gl') {
      return playerGrenadePref[String(pl.uuid)] || 'scguns:he_grenade_round';
    }
    return spec.ammo[0];
  }

  let searchList = spec.ammo.slice();
  if (spec.type == 'gl') {
    let pref = playerGrenadePref[String(pl.uuid)];
    if (pref) {
      searchList = [pref].concat(spec.ammo.filter(x => x != pref));
    }
  }

  let inv = pl.inventory;
  for (let a = 0; searchList.length > a; a++) {
    let target = searchList[a];
    for (let s = 0; inv.containerSize > s; s++) {
      let st = inv.getItem(s);
      if (st && !st.isEmpty() && String(st.id) == target) {
        if (spec.type == 'flame') {
          let flameFuel = Number(pl.persistentData.getInt('tp_flame_fuel') || 0);
          if (flameFuel > 0) {
            pl.persistentData.putInt('tp_flame_fuel', flameFuel - 1);
            return target;
          }
          st.shrink(1);
          pl.persistentData.putInt('tp_flame_fuel', 7);
          return target;
        }
        st.shrink(1);
        return target;
      }
    }
  }
  return null;
}

// Нативный выстрел через внутренний ProjectileManager мода Scorched Guns!
function fireNativeScguns(lvl, pl, gunId, usedAmmo, mx, my, mz, safeYaw, safePitch) {
  if (!ScgunsProjManager) return false;
  try {
    let gunStack = Item.of(gunId, 1);
    let ammoItem = Item.of(usedAmmo, 1).item;
    let gunItem = gunStack.item;
    let modifiedGun = gunItem.getModifiedGun(gunStack);
    let factory = ScgunsProjManager.getInstance().getFactory(ammoItem);
    let projEntity = factory.create(lvl, pl, gunStack, gunItem, modifiedGun);
    if (!projEntity) return false;

    let lk = getVec(safeYaw, safePitch);
    let speed = modifiedGun.getProjectile().getSpeed();
    let spread = modifiedGun.getGeneral().getSpread() * 0.015;

    let vx = (lk.x + (Math.random() - 0.5) * spread) * speed;
    let vy = (lk.y + (Math.random() - 0.5) * spread) * speed;
    let vz = (lk.z + (Math.random() - 0.5) * spread) * speed;

    projEntity.setPos(mx, my, mz);
    projEntity.setYRot(safeYaw);
    projEntity.setXRot(safePitch);
    projEntity.lerpMotion(vx, vy, vz);
    lvl.addFreshEntity(projEntity);

       projEntity.setPos(mx, my, mz);
    projEntity.setYRot(safeYaw);
    projEntity.setXRot(safePitch);
    projEntity.lerpMotion(vx, vy, vz);
    lvl.addFreshEntity(projEntity);

    // Проигрываем точный оригинальный звук выстрела прямо из конфига оружия Scorched Guns!
    let fireSoundLoc = modifiedGun.getSounds().getFire();
    if (fireSoundLoc) {
      let dimId = String(lvl.dimensionKey.location());
      lvl.server.runCommandSilent(`execute in ${dimId} run playsound ${String(fireSoundLoc)} player @a ${mx.toFixed(1)} ${my.toFixed(1)} ${mz.toFixed(1)} 2.0 1.0`);
    }
    return true;
  } catch (err) {
    pl.tell(`§c[Debug SCGuns] ${err}`);
    return false;
  }
}

function shootTurret(pl, lvl, bx, by, bz, disp, gunId, yaw, pitch) {
  if (!lvl.server) return;
  let spec = TURRET_SPECS[gunId];
  if (!spec) return;

  let key = String(pl.uuid);
  let now = Number(lvl.server.tickCount);
  if ((cdMap[key] || 0) > now) return;

  let safeYaw = isNaN(Number(yaw)) ? 0 : Number(yaw);
  let safePitch = isNaN(Number(pitch)) ? 0 : Number(pitch);

  let usedAmmo = takeAmmoTyped(pl, spec);
  if (!usedAmmo) {
    pl.statusMessage = `§cНет боеприпасов! Требуется: §f${spec.ammo[0]}`;
    cdMap[key] = now + 10;
    return;
  }

  cdMap[key] = now + spec.cd;

  if (spec.type == 'gl') {
    pl.statusMessage = `§eВыстрел: ${GRENADE_NAMES[usedAmmo] || usedAmmo}`;
  }

  let lk = getVec(safeYaw, safePitch);
  let mx = bx + 0.5 + lk.x * 1.25;
  let my = by + 1.05 + lk.y * 1.25;
  let mz = bz + 0.5 + lk.z * 1.25;

  // Анимация отдачи ствола
  if (disp) {
    let uid = disp.stringUuid;
    let rec = (spec.type == 'flame') ? -0.04 : ((spec.type == 'mg') ? -0.11 : -0.18);
    lvl.server.runCommandSilent(`data modify entity ${uid} Rotation set value [${safeYaw.toFixed(1)}f,${safePitch.toFixed(1)}f]`);
    lvl.server.runCommandSilent(`data modify entity ${uid} transformation.translation set value [0.0f,0.0f,${rec}f]`);
    lvl.server.scheduleInTicks(1, () => {
      if (disp && disp.isAlive()) {
        lvl.server.runCommandSilent(`data modify entity ${uid} transformation.translation set value [0.0f,0.0f,0.0f]`);
      }
    });
  }

  // Вызываем нативный конструктор снарядов Scorched Guns (оригинальная 3D-модель, баллистика, газ, огонь, рикошеты и пламя Spitfire!)
  let firedNative = fireNativeScguns(lvl, pl, gunId, usedAmmo, mx, my, mz, safeYaw, safePitch);

  // Звук выстрела + дульная вспышка
  let dimId = String(lvl.dimensionKey.location());
  let px = mx.toFixed(2);
  let py = my.toFixed(2);
  let pz = mz.toFixed(2);

  if (spec.type == 'flame') {
    lvl.server.runCommandSilent(`execute in ${dimId} run playsound ${spec.sound} player @a ${bx} ${by} ${bz} 1.5 1.0`);
    if (!firedNative) {
      for (let f = 1; 7 >= f; f++) {
        let dist = f * 1.5;
        let fx = mx + lk.x * dist + (Math.random() - 0.5) * (0.2 * f);
        let fy = my + lk.y * dist + (Math.random() - 0.5) * (0.2 * f);
        let fz = mz + lk.z * dist + (Math.random() - 0.5) * (0.2 * f);
        lvl.server.runCommandSilent(`execute in ${dimId} run particle minecraft:flame ${fx.toFixed(2)} ${fy.toFixed(2)} ${fz.toFixed(2)} ${(lk.x * 0.3).toFixed(2)} ${(lk.y * 0.3).toFixed(2)} ${(lk.z * 0.3).toFixed(2)} 0.06 3 force`);
      }
    }
  } else {
    lvl.server.runCommandSilent(`execute in ${dimId} run particle minecraft:flame ${px} ${py} ${pz} 0.04 0.04 0.04 0.02 3 force`);
    lvl.server.runCommandSilent(`execute in ${dimId} run particle minecraft:smoke ${px} ${py} ${pz} 0.06 0.06 0.06 0.02 4 force`);
  }
}

function giveTriggerItem(pl) {
  let held = pl.mainHandItem;
  if (held && !held.isEmpty()) return;
  let trig = Item.of('minecraft:lever', 1);
  trig.setCustomName(Text.of('§eГашетка станка §7(ПКМ — огонь, ЛКМ — тип гранаты)'));
  pl.setMainHandItem(trig);
}

function removeTriggerItem(pl) {
  let inv = pl.inventory;
  for (let s = 0; inv.containerSize > s; s++) {
    let st = inv.getItem(s);
    if (st && !st.isEmpty() && String(st.id) == 'minecraft:lever' && st.hoverName.string.includes('Гашетка станка')) {
      st.shrink(st.count);
    }
  }
}

ItemEvents.firstLeftClicked(event => {
  let pl = event.player;
  if (!event.level.server) return;
  let mnt = getTag(pl, 'tp_mnt:');
  if (!mnt) return;

  let p = mnt.split('_');
  let disp = findDisp(event.level, parseInt(p[0]), parseInt(p[1]), parseInt(p[2]));
  let gunId = getTag(disp, 'tp_gun:');
  let spec = TURRET_SPECS[gunId];
  if (!spec || spec.type != 'gl') return;

  let key = String(pl.uuid);
  let cur = playerGrenadePref[key] || GRENADE_TYPES[0];
  let idx = GRENADE_TYPES.indexOf(cur);
  let next = GRENADE_TYPES[(idx + 1) % GRENADE_TYPES.length];
  playerGrenadePref[key] = next;

  event.level.server.runCommandSilent(`playsound minecraft:ui.button.click player ${pl.username} ${pl.x.toFixed(1)} ${pl.y.toFixed(1)} ${pl.z.toFixed(1)} 0.8 1.4`);
  pl.statusMessage = `§6Тип гранаты: ${GRENADE_NAMES[next]}`;
});

BlockEvents.rightClicked('kubejs:gun_tripod', event => {
  if (event.hand != 'MAIN_HAND') return;
  let pl = event.player;
  let lvl = event.level;
  if (!lvl.server) return;

  let bx = event.block.x;
  let by = event.block.y;
  let bz = event.block.z;
  let disp = findDisp(lvl, bx, by, bz);
  let gunId = getTag(disp, 'tp_gun:');
  let held = pl.mainHandItem;
  let rawHeldId = (held && !held.isEmpty()) ? String(held.id) : '';
  let pYaw = getPlayerYaw(pl);
  let pPitch = getPlayerPitch(pl);

  if (!gunId) {
    if (TURRET_SPECS[rawHeldId]) {
      if (disp) disp.discard();
      let yaw = Math.round(pYaw);

      let d = lvl.createEntity('minecraft:item_display');
      d.setPosition(bx + 0.5, by + 1.08, bz + 0.5);
      d.tags.add('tp_disp');
      d.tags.add(`tp_gun:${rawHeldId}`);
      d.tags.add(`tp_yaw:${yaw}`);
      d.spawn();

      lvl.server.runCommandSilent(`data merge entity ${d.stringUuid} {Rotation:[${yaw}f,0f],teleport_duration:1,interpolation_duration:1,item:{id:"${rawHeldId}",count:1},item_display:"fixed",transformation:{translation:[0f,0f,0f],left_rotation:[0f,-0.7071f,0f,0.7071f],scale:[0.9f,0.9f,0.9f],right_rotation:[0f,0f,0f,1f]}}`);

      if (!pl.isCreative()) held.shrink(1);
      lvl.server.runCommandSilent(`playsound minecraft:block.anvil.place block @a ${bx} ${by} ${bz} 0.7 1.5`);
      pl.tell(`§a[Тренога] Установлено: §e${held.hoverName.string}`);
    } else {
      pl.tell('§c[Тренога] Поддерживаются только: Gattaler, Thunderhead, Spitfire, Earths Corpse, Cogloader, Dozier RL, Hammer GL, Triquetra.');
    }
    return;
  }

  let mnt = getTag(pl, 'tp_mnt:');

  if (pl.isCrouching() && held.isEmpty() && !mnt) {
    if (disp) disp.discard();
    pl.give(Item.of(gunId, 1));
    pl.tell('§e[Тренога] Оружие снято.');
    return;
  }

  if (!mnt) {
    clearMountTag(pl);
    pl.tags.add(`tp_mnt:${bx}_${by}_${bz}`);
    mountTime[String(pl.uuid)] = Number(lvl.server.tickCount);
    giveTriggerItem(pl);
    let hint = (TURRET_SPECS[gunId] && TURRET_SPECS[gunId].type == 'gl') ? ' ПКМ — огонь, ЛКМ — сменить тип гранаты, Shift — отойти.' : ' ПКМ — огонь, Shift — отойти.';
    pl.tell(`§a[Тренога] Вы встали за станок!${hint}`);
    return;
  }

  let rawYaw = getTag(disp, 'tp_yaw:');
  let byaw = rawYaw !== null ? Number(rawYaw) : pYaw;
  if (isNaN(byaw)) byaw = pYaw;
  shootTurret(pl, lvl, bx, by, bz, disp, gunId, byaw + clampV(normAng(pYaw - byaw), -55, 55), clampV(pPitch, -38, 30));
});

ItemEvents.rightClicked(event => {
  if (event.hand != 'MAIN_HAND') return;
  let pl = event.player;
  if (!event.level.server) return;
  let mnt = getTag(pl, 'tp_mnt:');
  if (!mnt) return;

  let p = mnt.split('_');
  let bx = parseInt(p[0]);
  let by = parseInt(p[1]);
  let bz = parseInt(p[2]);
  let disp = findDisp(event.level, bx, by, bz);
  let gunId = getTag(disp, 'tp_gun:');
  if (!gunId) {
    clearMountTag(pl);
    removeTriggerItem(pl);
    return;
  }

  let pYaw = getPlayerYaw(pl);
  let pPitch = getPlayerPitch(pl);
  let rawYaw = getTag(disp, 'tp_yaw:');
  let byaw = rawYaw !== null ? Number(rawYaw) : pYaw;
  if (isNaN(byaw)) byaw = pYaw;
  shootTurret(pl, event.level, bx, by, bz, disp, gunId, byaw + clampV(normAng(pYaw - byaw), -55, 55), clampV(pPitch, -38, 30));
});

ServerEvents.tick(event => {
  let tick = Number(event.server.tickCount);

  event.server.players.forEach(pl => {
    let mnt = getTag(pl, 'tp_mnt:');
    if (!mnt) return;

    let started = mountTime[String(pl.uuid)] || 0;
    if (pl.isCrouching() && (tick - started) > 5) {
      clearMountTag(pl);
      removeTriggerItem(pl);
      pl.statusMessage = '§eВы отошли от станка.';
      return;
    }

    let p = mnt.split('_');
    let bx = parseInt(p[0]);
    let by = parseInt(p[1]);
    let bz = parseInt(p[2]);
    let disp = findDisp(pl.level, bx, by, bz);
    if (!disp) {
      clearMountTag(pl);
      removeTriggerItem(pl);
      return;
    }

    let pYaw = getPlayerYaw(pl);
    let pPitch = getPlayerPitch(pl);
    let rawYaw = getTag(disp, 'tp_yaw:');
    let byaw = rawYaw !== null ? Number(rawYaw) : pYaw;
    if (isNaN(byaw)) byaw = pYaw;

    let cy = byaw + clampV(normAng(pYaw - byaw), -55, 55);
    let cp = clampV(pPitch, -38, 30);

    event.server.runCommandSilent(`data modify entity ${disp.stringUuid} Rotation set value [${cy.toFixed(1)}f,${cp.toFixed(1)}f]`);

    let lk = getVec(byaw, 0);
    let tx = bx + 0.5 - lk.x * 1.15;
    let ty = by;
    let tz = bz + 0.5 - lk.z * 1.15;
    let distSq = (pl.x - tx) * (pl.x - tx) + (pl.z - tz) * (pl.z - tz);
    if (distSq > 0.05) {
      event.server.runCommandSilent(`tp ${pl.username} ${tx.toFixed(2)} ${ty.toFixed(2)} ${tz.toFixed(2)}`);
    }
  });
});

BlockEvents.broken('kubejs:gun_tripod', event => {
  let disp = findDisp(event.level, event.block.x, event.block.y, event.block.z);
  if (disp) {
    let g = getTag(disp, 'tp_gun:');
    if (g) event.block.popItem(Item.of(g, 1));
    disp.discard();
  }
});

// Автоматический поворот треноги по взгляду игрока при установке
BlockEvents.placed('kubejs:gun_tripod', event => {
  if (!event.entity) return;
  let facing = String(event.entity.horizontalFacing);
  event.block.set('kubejs:gun_tripod', { facing: facing });
});
